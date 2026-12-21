package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"math"
	"sort"
	"strings"

	"creditunionfinder/internal/model"
)

// ListFilter contém filtros já validados pela camada service.
type ListFilter struct {
	Query           string
	State           string
	City            string
	Language        string
	ProductCategory string
	MembershipField string
	MinAssets       *int64
	MaxAssets       *int64
	MinRating       *float64
	Near            *Near
	Sort            string // name | -total_assets | -avg_rating | distance
	Limit           int
	Offset          int
}

type Near struct {
	Lat, Lng, RadiusKm float64
}

type ListResult struct {
	Items []model.CreditUnionSummary
	Total int
}

// sortClauses mapeia o parâmetro público de sort para ORDER BY fixo (whitelist).
var sortClauses = map[string]string{
	"name":          "cu.name COLLATE NOCASE ASC, cu.id ASC",
	"-total_assets": "cu.total_assets DESC, cu.id ASC",
	"-avg_rating":   "cu.avg_rating DESC, cu.ratings_count DESC, cu.id ASC",
	"distance":      "cu.id ASC",
}

// buildWhere monta o WHERE com placeholders e retorna os argumentos na mesma ordem.
func buildWhere(f ListFilter) (string, []any) {
	conds := []string{"1=1"}
	var args []any

	if f.Query != "" {
		like := "%" + escapeLike(f.Query) + "%"
		conds = append(conds, `(cu.name LIKE ? ESCAPE '\' OR cu.hq_city LIKE ? ESCAPE '\')`)
		args = append(args, like, like)
	}
	if f.State != "" {
		conds = append(conds, "cu.hq_state = ?")
		args = append(args, f.State)
	}
	if f.City != "" {
		conds = append(conds, "cu.hq_city = ? COLLATE NOCASE")
		args = append(args, f.City)
	}
	if f.Language != "" {
		conds = append(conds, `EXISTS (SELECT 1 FROM credit_union_languages cl
			WHERE cl.credit_union_id = cu.id AND cl.language_code = ?)`)
		args = append(args, f.Language)
	}
	if f.ProductCategory != "" {
		conds = append(conds, `EXISTS (SELECT 1 FROM credit_union_products cp
			JOIN products p ON p.id = cp.product_id
			WHERE cp.credit_union_id = cu.id AND p.category = ?)`)
		args = append(args, f.ProductCategory)
	}
	if f.MembershipField != "" {
		conds = append(conds, "cu.membership_field = ?")
		args = append(args, f.MembershipField)
	}
	if f.MinAssets != nil {
		conds = append(conds, "cu.total_assets >= ?")
		args = append(args, *f.MinAssets)
	}
	if f.MaxAssets != nil {
		conds = append(conds, "cu.total_assets <= ?")
		args = append(args, *f.MaxAssets)
	}
	if f.MinRating != nil {
		conds = append(conds, "cu.avg_rating >= ?")
		args = append(args, *f.MinRating)
	}
	return strings.Join(conds, " AND "), args
}

const summaryColumns = `cu.id, cu.name, cu.charter_code, cu.membership_field, cu.hq_city, cu.hq_state,
	cu.lat, cu.lng, cu.total_assets, cu.members_count, cu.avg_rating, cu.ratings_count`

// List devolve credit unions filtradas e paginadas.
// Com filtro de proximidade, a distância é calculada em Go (haversine) e a paginação
// acontece depois do filtro de raio; o volume de dados mock torna isso aceitável.
func (s *Store) List(ctx context.Context, f ListFilter) (ListResult, error) {
	where, args := buildWhere(f)
	order, ok := sortClauses[f.Sort]
	if !ok {
		order = sortClauses["name"]
	}

	if f.Near != nil {
		return s.listNear(ctx, f, where, args, order)
	}

	var total int
	countQuery := "SELECT COUNT(*) FROM credit_unions cu WHERE " + where
	if err := s.db.QueryRowContext(ctx, countQuery, args...).Scan(&total); err != nil {
		return ListResult{}, fmt.Errorf("contar credit unions: %w", err)
	}

	query := "SELECT " + summaryColumns + " FROM credit_unions cu WHERE " + where +
		" ORDER BY " + order + " LIMIT ? OFFSET ?"
	pageArgs := append(append([]any{}, args...), f.Limit, f.Offset)
	items, err := s.querySummaries(ctx, query, pageArgs...)
	if err != nil {
		return ListResult{}, err
	}
	if err := s.attachLanguages(ctx, items); err != nil {
		return ListResult{}, err
	}
	return ListResult{Items: items, Total: total}, nil
}

func (s *Store) listNear(ctx context.Context, f ListFilter, where string, args []any, order string) (ListResult, error) {
	query := "SELECT " + summaryColumns + " FROM credit_unions cu WHERE " + where + " ORDER BY " + order
	all, err := s.querySummaries(ctx, query, args...)
	if err != nil {
		return ListResult{}, err
	}

	within := make([]model.CreditUnionSummary, 0, len(all))
	for _, cu := range all {
		d := HaversineKm(f.Near.Lat, f.Near.Lng, cu.Location.Lat, cu.Location.Lng)
		if d > f.Near.RadiusKm {
			continue
		}
		dist := math.Round(d*10) / 10
		cu.DistanceKm = &dist
		within = append(within, cu)
	}
	if f.Sort == "distance" {
		sort.SliceStable(within, func(i, j int) bool {
			return *within[i].DistanceKm < *within[j].DistanceKm
		})
	}

	total := len(within)
	start := f.Offset
	if start > total {
		start = total
	}
	end := start + f.Limit
	if end > total {
		end = total
	}
	page := within[start:end]
	if err := s.attachLanguages(ctx, page); err != nil {
		return ListResult{}, err
	}
	return ListResult{Items: page, Total: total}, nil
}

func (s *Store) querySummaries(ctx context.Context, query string, args ...any) ([]model.CreditUnionSummary, error) {
	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("consultar credit unions: %w", err)
	}
	defer rows.Close()

	items := []model.CreditUnionSummary{}
	for rows.Next() {
		var cu model.CreditUnionSummary
		if err := rows.Scan(&cu.ID, &cu.Name, &cu.CharterCode, &cu.MembershipField, &cu.HQCity, &cu.HQState,
			&cu.Location.Lat, &cu.Location.Lng, &cu.TotalAssets, &cu.MembersCount, &cu.AvgRating, &cu.RatingsCount); err != nil {
			return nil, fmt.Errorf("ler linha: %w", err)
		}
		cu.Languages = []string{}
		items = append(items, cu)
	}
	return items, rows.Err()
}

func (s *Store) attachLanguages(ctx context.Context, items []model.CreditUnionSummary) error {
	if len(items) == 0 {
		return nil
	}
	placeholders := make([]string, len(items))
	args := make([]any, len(items))
	index := make(map[int64]int, len(items))
	for i, cu := range items {
		placeholders[i] = "?"
		args[i] = cu.ID
		index[cu.ID] = i
	}
	query := `SELECT credit_union_id, language_code FROM credit_union_languages
		WHERE credit_union_id IN (` + strings.Join(placeholders, ",") + `)
		ORDER BY language_code`
	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return fmt.Errorf("carregar idiomas: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var id int64
		var code string
		if err := rows.Scan(&id, &code); err != nil {
			return err
		}
		if i, ok := index[id]; ok {
			items[i].Languages = append(items[i].Languages, code)
		}
	}
	return rows.Err()
}

// GetDetail devolve o cadastro completo de uma credit union.
func (s *Store) GetDetail(ctx context.Context, id int64) (model.CreditUnionDetail, error) {
	var d model.CreditUnionDetail
	row := s.db.QueryRowContext(ctx, `
		SELECT id, name, charter_code, founded_year, description, membership_field,
			hq_address, hq_city, hq_state, hq_zip, lat, lng,
			total_assets, members_count, deposits, loans, net_worth, capital_ratio,
			website, phone, email, avg_rating, ratings_count, is_mock
		FROM credit_unions WHERE id = ?`, id)

	var mock int
	err := row.Scan(&d.ID, &d.Name, &d.CharterCode, &d.FoundedYear, &d.Description, &d.MembershipField,
		&d.HQ.Street, &d.HQ.City, &d.HQ.State, &d.HQ.Zip, &d.Location.Lat, &d.Location.Lng,
		&d.Financials.TotalAssets, &d.Financials.MembersCount, &d.Financials.Deposits, &d.Financials.Loans,
		&d.Financials.NetWorth, &d.Financials.CapitalRatio,
		&d.Contact.Website, &d.Contact.Phone, &d.Contact.Email,
		&d.Rating.Average, &d.Rating.Count, &mock)
	if errors.Is(err, sql.ErrNoRows) {
		return d, ErrNotFound
	}
	if err != nil {
		return d, fmt.Errorf("ler credit union: %w", err)
	}
	d.IsMock = boolFromInt(mock)

	if d.Branches, err = s.branchesOf(ctx, id, "", ""); err != nil {
		return d, err
	}
	if d.Products, err = s.productsOf(ctx, id); err != nil {
		return d, err
	}
	if d.Languages, err = s.languagesOf(ctx, id); err != nil {
		return d, err
	}
	if d.Channels, err = s.channelsOf(ctx, id); err != nil {
		return d, err
	}
	if d.Badges, err = s.badgesOf(ctx, id); err != nil {
		return d, err
	}
	if d.Reviews, err = s.reviewsOf(ctx, id, 10); err != nil {
		return d, err
	}
	return d, nil
}

// ListBranches devolve as agências de uma credit union, com filtro opcional de estado/cidade.
// Retorna ErrNotFound se a credit union não existir.
func (s *Store) ListBranches(ctx context.Context, id int64, state, city string) ([]model.Branch, error) {
	var exists int
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM credit_unions WHERE id = ?`, id).Scan(&exists); err != nil {
		return nil, err
	}
	if exists == 0 {
		return nil, ErrNotFound
	}
	return s.branchesOf(ctx, id, state, city)
}

func (s *Store) branchesOf(ctx context.Context, cuID int64, state, city string) ([]model.Branch, error) {
	query := `SELECT id, credit_union_id, name, address, city, state, zip, lat, lng,
		opening_hours, has_atm, has_drive_thru
		FROM branches WHERE credit_union_id = ?`
	args := []any{cuID}
	if state != "" {
		query += " AND state = ?"
		args = append(args, state)
	}
	if city != "" {
		query += " AND city = ? COLLATE NOCASE"
		args = append(args, city)
	}
	query += " ORDER BY state, city, name"

	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("consultar agências: %w", err)
	}
	defer rows.Close()

	out := []model.Branch{}
	for rows.Next() {
		var b model.Branch
		var atm, drive int
		if err := rows.Scan(&b.ID, &b.CreditUnionID, &b.Name, &b.Address.Street, &b.Address.City, &b.Address.State,
			&b.Address.Zip, &b.Location.Lat, &b.Location.Lng, &b.OpeningHours, &atm, &drive); err != nil {
			return nil, err
		}
		b.HasATM = boolFromInt(atm)
		b.HasDriveThru = boolFromInt(drive)
		out = append(out, b)
	}
	return out, rows.Err()
}

func (s *Store) productsOf(ctx context.Context, cuID int64) ([]model.Product, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT p.id, p.name, p.category, p.description, p.apr_min, p.apr_max, p.fee_info
		FROM products p
		JOIN credit_union_products cp ON cp.product_id = p.id
		WHERE cp.credit_union_id = ?
		ORDER BY p.category, p.name`, cuID)
	if err != nil {
		return nil, fmt.Errorf("consultar produtos: %w", err)
	}
	defer rows.Close()

	out := []model.Product{}
	for rows.Next() {
		var p model.Product
		var aprMin, aprMax sql.NullFloat64
		if err := rows.Scan(&p.ID, &p.Name, &p.Category, &p.Description, &aprMin, &aprMax, &p.FeeInfo); err != nil {
			return nil, err
		}
		p.APRMin = nullFloat(aprMin)
		p.APRMax = nullFloat(aprMax)
		out = append(out, p)
	}
	return out, rows.Err()
}

func (s *Store) languagesOf(ctx context.Context, cuID int64) ([]model.Language, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT l.code, l.name, cl.bilingual_agents
		FROM credit_union_languages cl
		JOIN languages l ON l.code = cl.language_code
		WHERE cl.credit_union_id = ?
		ORDER BY l.name`, cuID)
	if err != nil {
		return nil, fmt.Errorf("consultar idiomas: %w", err)
	}
	defer rows.Close()

	out := []model.Language{}
	for rows.Next() {
		var l model.Language
		if err := rows.Scan(&l.Code, &l.Name, &l.BilingualAgents); err != nil {
			return nil, err
		}
		out = append(out, l)
	}
	return out, rows.Err()
}

func (s *Store) channelsOf(ctx context.Context, cuID int64) ([]model.Channel, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT kind, label, value, hours FROM channels WHERE credit_union_id = ? ORDER BY kind`, cuID)
	if err != nil {
		return nil, fmt.Errorf("consultar canais: %w", err)
	}
	defer rows.Close()

	out := []model.Channel{}
	for rows.Next() {
		var c model.Channel
		if err := rows.Scan(&c.Kind, &c.Label, &c.Value, &c.Hours); err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

func (s *Store) badgesOf(ctx context.Context, cuID int64) ([]model.Badge, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT b.code, b.name, b.description, cb.granted_year
		FROM credit_union_badges cb
		JOIN badges b ON b.id = cb.badge_id
		WHERE cb.credit_union_id = ?
		ORDER BY b.name`, cuID)
	if err != nil {
		return nil, fmt.Errorf("consultar selos: %w", err)
	}
	defer rows.Close()

	out := []model.Badge{}
	for rows.Next() {
		var b model.Badge
		if err := rows.Scan(&b.Code, &b.Name, &b.Description, &b.GrantedYear); err != nil {
			return nil, err
		}
		out = append(out, b)
	}
	return out, rows.Err()
}

func (s *Store) reviewsOf(ctx context.Context, cuID int64, limit int) ([]model.Review, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT rating, comment, created_at FROM reviews
		WHERE credit_union_id = ? ORDER BY created_at DESC, id DESC LIMIT ?`, cuID, limit)
	if err != nil {
		return nil, fmt.Errorf("consultar avaliações: %w", err)
	}
	defer rows.Close()

	out := []model.Review{}
	for rows.Next() {
		var r model.Review
		if err := rows.Scan(&r.Rating, &r.Comment, &r.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

// Facets devolve os valores disponíveis para montar filtros no front.
func (s *Store) Facets(ctx context.Context) (model.Facets, error) {
	var f model.Facets
	var err error

	if f.States, err = s.facetQuery(ctx, `
		SELECT hq_state, '', COUNT(*) FROM credit_unions GROUP BY hq_state ORDER BY hq_state`); err != nil {
		return f, err
	}
	if f.Languages, err = s.facetQuery(ctx, `
		SELECT cl.language_code, l.name, COUNT(*) FROM credit_union_languages cl
		JOIN languages l ON l.code = cl.language_code
		GROUP BY cl.language_code, l.name ORDER BY l.name`); err != nil {
		return f, err
	}
	if f.ProductCategories, err = s.facetQuery(ctx, `
		SELECT p.category, '', COUNT(DISTINCT cp.credit_union_id) FROM credit_union_products cp
		JOIN products p ON p.id = cp.product_id
		GROUP BY p.category ORDER BY p.category`); err != nil {
		return f, err
	}
	if f.MembershipFields, err = s.facetQuery(ctx, `
		SELECT membership_field, '', COUNT(*) FROM credit_unions
		GROUP BY membership_field ORDER BY membership_field`); err != nil {
		return f, err
	}
	if err := s.db.QueryRowContext(ctx,
		`SELECT COALESCE(MIN(total_assets),0), COALESCE(MAX(total_assets),0) FROM credit_unions`,
	).Scan(&f.AssetRange.Min, &f.AssetRange.Max); err != nil {
		return f, err
	}
	return f, nil
}

func (s *Store) facetQuery(ctx context.Context, query string) ([]model.FacetValue, error) {
	rows, err := s.db.QueryContext(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("consultar facets: %w", err)
	}
	defer rows.Close()

	out := []model.FacetValue{}
	for rows.Next() {
		var v model.FacetValue
		if err := rows.Scan(&v.Value, &v.Label, &v.Count); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

// escapeLike protege % e _ em buscas LIKE para que o usuário busque texto literal.
func escapeLike(s string) string {
	r := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
	return r.Replace(s)
}

// HaversineKm calcula a distância em km entre dois pontos (lat/lng em graus).
func HaversineKm(lat1, lng1, lat2, lng2 float64) float64 {
	const earthRadiusKm = 6371.0
	toRad := func(d float64) float64 { return d * math.Pi / 180 }
	dLat := toRad(lat2 - lat1)
	dLng := toRad(lng2 - lng1)
	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(toRad(lat1))*math.Cos(toRad(lat2))*math.Sin(dLng/2)*math.Sin(dLng/2)
	return 2 * earthRadiusKm * math.Asin(math.Min(1, math.Sqrt(a)))
}
