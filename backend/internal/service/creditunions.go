// Package service valida parâmetros da API e coordena o store.
package service

import (
	"context"
	"fmt"
	"math"
	"net/url"
	"regexp"
	"strconv"
	"strings"

	"creditunionfinder/internal/model"
	"creditunionfinder/internal/store"
)

const (
	DefaultPerPage = 20
	MaxPerPage     = 100
	MaxRadiusKm    = 500.0
	MaxQueryLength = 100
)

var (
	reState      = regexp.MustCompile(`^[A-Z]{2}$`)
	reLanguage   = regexp.MustCompile(`^[a-z]{2}$`)
	reMembership = regexp.MustCompile(`^[A-Za-z ]{1,40}$`)
)

var (
	validCategories = map[string]bool{"checking": true, "savings": true, "card": true, "loan": true, "digital": true}
	validSorts      = map[string]bool{"name": true, "-total_assets": true, "-avg_rating": true, "distance": true}
	allowedListKeys = map[string]bool{
		"q": true, "state": true, "city": true, "language": true, "product_category": true,
		"membership_field": true, "min_assets": true, "max_assets": true, "min_rating": true,
		"lat": true, "lng": true, "radius_km": true, "sort": true, "page": true, "per_page": true,
	}
)

// ValidationError agrupa os erros por campo para responder 400.
type ValidationError struct {
	Fields map[string]string
}

func (e *ValidationError) Error() string {
	return "parâmetros inválidos"
}

type Service struct {
	store *store.Store
}

func New(s *store.Store) *Service {
	return &Service{store: s}
}

// ListResponse é o formato paginado de /credit-unions.
type ListResponse struct {
	Data []model.CreditUnionSummary `json:"data"`
	Meta PageMeta                   `json:"meta"`
}

type PageMeta struct {
	Page       int `json:"page"`
	PerPage    int `json:"per_page"`
	Total      int `json:"total"`
	TotalPages int `json:"total_pages"`
}

// List valida os query params, consulta o store e monta a paginação.
func (s *Service) List(ctx context.Context, q url.Values) (ListResponse, error) {
	f, page, perPage, err := parseList(q)
	if err != nil {
		return ListResponse{}, err
	}
	f.Limit = perPage
	f.Offset = (page - 1) * perPage

	res, err := s.store.List(ctx, f)
	if err != nil {
		return ListResponse{}, err
	}
	totalPages := 0
	if res.Total > 0 {
		totalPages = int(math.Ceil(float64(res.Total) / float64(perPage)))
	}
	return ListResponse{
		Data: res.Items,
		Meta: PageMeta{Page: page, PerPage: perPage, Total: res.Total, TotalPages: totalPages},
	}, nil
}

func (s *Service) Detail(ctx context.Context, id int64) (model.CreditUnionDetail, error) {
	if id <= 0 {
		return model.CreditUnionDetail{}, &ValidationError{Fields: map[string]string{"id": "deve ser um inteiro positivo"}}
	}
	return s.store.GetDetail(ctx, id)
}

func (s *Service) Branches(ctx context.Context, id int64, q url.Values) ([]model.Branch, error) {
	if id <= 0 {
		return nil, &ValidationError{Fields: map[string]string{"id": "deve ser um inteiro positivo"}}
	}
	verr := &ValidationError{Fields: map[string]string{}}
	state := strings.ToUpper(strings.TrimSpace(q.Get("state")))
	if state != "" && !reState.MatchString(state) {
		verr.Fields["state"] = "use o código de 2 letras do estado, ex.: TX"
	}
	city := strings.TrimSpace(q.Get("city"))
	if len(city) > 60 {
		verr.Fields["city"] = "máximo de 60 caracteres"
	}
	if len(verr.Fields) > 0 {
		return nil, verr
	}
	return s.store.ListBranches(ctx, id, state, city)
}

func (s *Service) Facets(ctx context.Context) (model.Facets, error) {
	return s.store.Facets(ctx)
}

func parseList(q url.Values) (store.ListFilter, int, int, error) {
	var f store.ListFilter
	fields := map[string]string{}

	for key := range q {
		if !allowedListKeys[key] {
			fields[key] = "parâmetro desconhecido"
		}
	}

	f.Query = strings.TrimSpace(q.Get("q"))
	if len(f.Query) > MaxQueryLength {
		fields["q"] = fmt.Sprintf("máximo de %d caracteres", MaxQueryLength)
	}

	if v := strings.ToUpper(strings.TrimSpace(q.Get("state"))); v != "" {
		if reState.MatchString(v) {
			f.State = v
		} else {
			fields["state"] = "use o código de 2 letras do estado, ex.: TX"
		}
	}

	f.City = strings.TrimSpace(q.Get("city"))
	if len(f.City) > 60 {
		fields["city"] = "máximo de 60 caracteres"
	}

	if v := strings.ToLower(strings.TrimSpace(q.Get("language"))); v != "" {
		if reLanguage.MatchString(v) {
			f.Language = v
		} else {
			fields["language"] = "use o código ISO de 2 letras, ex.: es"
		}
	}

	if v := strings.TrimSpace(q.Get("product_category")); v != "" {
		if validCategories[v] {
			f.ProductCategory = v
		} else {
			fields["product_category"] = "use checking, savings, card, loan ou digital"
		}
	}

	if v := strings.TrimSpace(q.Get("membership_field")); v != "" {
		if reMembership.MatchString(v) {
			f.MembershipField = v
		} else {
			fields["membership_field"] = "use apenas letras e espaços, até 40 caracteres"
		}
	}

	f.MinAssets = parseInt64(q, "min_assets", fields)
	f.MaxAssets = parseInt64(q, "max_assets", fields)
	if f.MinAssets != nil && *f.MinAssets < 0 {
		fields["min_assets"] = "não pode ser negativo"
	}
	if f.MinAssets != nil && f.MaxAssets != nil && *f.MinAssets > *f.MaxAssets {
		fields["min_assets"] = "não pode ser maior que max_assets"
	}

	f.MinRating = parseFloat(q, "min_rating", fields)
	if f.MinRating != nil && (*f.MinRating < 0 || *f.MinRating > 5) {
		fields["min_rating"] = "deve estar entre 0 e 5"
	}

	f.Near = parseNear(q, fields)

	f.Sort = q.Get("sort")
	if f.Sort == "" {
		f.Sort = "name"
	}
	if !validSorts[f.Sort] {
		fields["sort"] = "use name, -total_assets, -avg_rating ou distance"
	}
	if f.Sort == "distance" && f.Near == nil {
		fields["sort"] = "distance exige lat, lng e radius_km"
	}

	page := parseIntDefault(q, "page", 1, fields)
	if page < 1 {
		fields["page"] = "deve ser maior ou igual a 1"
	}
	perPage := parseIntDefault(q, "per_page", DefaultPerPage, fields)
	if perPage < 1 || perPage > MaxPerPage {
		fields["per_page"] = fmt.Sprintf("deve estar entre 1 e %d", MaxPerPage)
	}

	if len(fields) > 0 {
		return f, 0, 0, &ValidationError{Fields: fields}
	}
	return f, page, perPage, nil
}

func parseNear(q url.Values, fields map[string]string) *store.Near {
	latS, lngS, radS := q.Get("lat"), q.Get("lng"), q.Get("radius_km")
	if latS == "" && lngS == "" && radS == "" {
		return nil
	}
	if latS == "" || lngS == "" || radS == "" {
		fields["lat"] = "lat, lng e radius_km devem ser enviados juntos"
		return nil
	}
	lat, err1 := strconv.ParseFloat(latS, 64)
	lng, err2 := strconv.ParseFloat(lngS, 64)
	rad, err3 := strconv.ParseFloat(radS, 64)
	if err1 != nil || err2 != nil || err3 != nil {
		fields["lat"] = "lat, lng e radius_km devem ser números"
		return nil
	}
	if lat < -90 || lat > 90 {
		fields["lat"] = "deve estar entre -90 e 90"
	}
	if lng < -180 || lng > 180 {
		fields["lng"] = "deve estar entre -180 e 180"
	}
	if rad <= 0 || rad > MaxRadiusKm {
		fields["radius_km"] = fmt.Sprintf("deve estar entre 0 (exclusivo) e %.0f", MaxRadiusKm)
	}
	if _, bad := fields["lat"]; bad {
		return nil
	}
	if _, bad := fields["lng"]; bad {
		return nil
	}
	if _, bad := fields["radius_km"]; bad {
		return nil
	}
	return &store.Near{Lat: lat, Lng: lng, RadiusKm: rad}
}

func parseInt64(q url.Values, key string, fields map[string]string) *int64 {
	s := strings.TrimSpace(q.Get(key))
	if s == "" {
		return nil
	}
	v, err := strconv.ParseInt(s, 10, 64)
	if err != nil {
		fields[key] = "deve ser um inteiro"
		return nil
	}
	return &v
}

func parseFloat(q url.Values, key string, fields map[string]string) *float64 {
	s := strings.TrimSpace(q.Get(key))
	if s == "" {
		return nil
	}
	v, err := strconv.ParseFloat(s, 64)
	if err != nil || math.IsNaN(v) || math.IsInf(v, 0) {
		fields[key] = "deve ser um número"
		return nil
	}
	return &v
}

func parseIntDefault(q url.Values, key string, def int, fields map[string]string) int {
	s := strings.TrimSpace(q.Get(key))
	if s == "" {
		return def
	}
	v, err := strconv.Atoi(s)
	if err != nil {
		fields[key] = "deve ser um inteiro"
		return def
	}
	return v
}
