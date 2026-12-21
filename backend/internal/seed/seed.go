// Package seed gera dados mock determinísticos (mesmo seed = mesmos dados).
package seed

import (
	"database/sql"
	"fmt"
	"math"
	"math/rand"
	"time"
)

type Options struct {
	Seed         int64
	CreditUnions int
}

// Populate insere cadastros fictícios em um banco já migrado.
// Deve rodar sobre um banco vazio; não apaga nada.
func Populate(conn *sql.DB, opt Options) error {
	if opt.CreditUnions <= 0 {
		return fmt.Errorf("CreditUnions deve ser > 0")
	}
	if opt.CreditUnions > len(nameStems)*len(nameSuffixes) {
		return fmt.Errorf("máximo de %d credit unions sem repetir nomes", len(nameStems)*len(nameSuffixes))
	}
	rng := rand.New(rand.NewSource(opt.Seed))

	tx, err := conn.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	productIDs, err := insertProducts(tx)
	if err != nil {
		return err
	}
	badgeIDs, err := insertBadges(tx)
	if err != nil {
		return err
	}
	if err := insertLanguages(tx); err != nil {
		return err
	}

	for i := 0; i < opt.CreditUnions; i++ {
		if err := insertCreditUnion(tx, rng, i, productIDs, badgeIDs); err != nil {
			return fmt.Errorf("credit union %d: %w", i, err)
		}
	}
	return tx.Commit()
}

func insertProducts(tx *sql.Tx) ([]int64, error) {
	ids := make([]int64, 0, len(productCatalog))
	for _, p := range productCatalog {
		res, err := tx.Exec(
			`INSERT INTO products (name, category, description, apr_min, apr_max, fee_info) VALUES (?,?,?,?,?,?)`,
			p.Name, p.Category, p.Description, p.APRMin, p.APRMax, p.FeeInfo,
		)
		if err != nil {
			return nil, err
		}
		id, _ := res.LastInsertId()
		ids = append(ids, id)
	}
	return ids, nil
}

func insertBadges(tx *sql.Tx) ([]int64, error) {
	ids := make([]int64, 0, len(badgeCatalog))
	for _, b := range badgeCatalog {
		res, err := tx.Exec(`INSERT INTO badges (code, name, description) VALUES (?,?,?)`, b.Code, b.Name, b.Description)
		if err != nil {
			return nil, err
		}
		id, _ := res.LastInsertId()
		ids = append(ids, id)
	}
	return ids, nil
}

func insertLanguages(tx *sql.Tx) error {
	for _, l := range languageCatalog {
		if _, err := tx.Exec(`INSERT INTO languages (code, name) VALUES (?,?)`, l.Code, l.Name); err != nil {
			return err
		}
	}
	return nil
}

var streets = []string{"Main", "Oak", "Market", "Lake", "Park", "Maple", "Cedar", "Center", "Broad", "River"}

func insertCreditUnion(tx *sql.Tx, rng *rand.Rand, i int, productIDs, badgeIDs []int64) error {
	stem := nameStems[i%len(nameStems)]
	suffix := nameSuffixes[(i/len(nameStems))%len(nameSuffixes)]
	name := stem + " " + suffix
	p := places[rng.Intn(len(places))]
	founded := 1930 + rng.Intn(90)
	membership := membershipFields[rng.Intn(len(membershipFields))]

	// Porte: de ~USD 50 mi a ~USD 15 bi, distribuição log-uniforme.
	assets := int64(50_000_000 * math.Exp(rng.Float64()*math.Log(300)))
	members := assets / int64(1500+rng.Intn(3000))
	deposits := int64(float64(assets) * (0.80 + 0.10*rng.Float64()))
	loans := int64(float64(assets) * (0.55 + 0.20*rng.Float64()))
	netWorth := int64(float64(assets) * (0.08 + 0.06*rng.Float64()))
	capital := math.Round(float64(netWorth)/float64(assets)*1000) / 10

	lat := p.Lat + (rng.Float64()-0.5)*0.05
	lng := p.Lng + (rng.Float64()-0.5)*0.05
	address := fmt.Sprintf("%d %s St", 100+rng.Intn(9000), streets[rng.Intn(len(streets))])
	zip := fmt.Sprintf("%05d", 10000+rng.Intn(89999))
	charter := fmt.Sprintf("MOCK-%05d", 10000+i)
	website := fmt.Sprintf("https://cu%03d.example.org", i+1)
	email := fmt.Sprintf("info@cu%03d.example.org", i+1)
	phone := fmt.Sprintf("555-01%02d", i%100)
	description := fmt.Sprintf("Cooperativa de crédito em %s, %s, com foco em membros da região. Dados fictícios (mock).", p.City, p.State)

	res, err := tx.Exec(`
		INSERT INTO credit_unions (name, charter_code, founded_year, description, hq_address, hq_city, hq_state, hq_zip,
			lat, lng, total_assets, members_count, deposits, loans, net_worth, capital_ratio, membership_field,
			website, phone, email, is_mock)
		VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`,
		name, charter, founded, description, address, p.City, p.State, zip,
		lat, lng, assets, members, deposits, loans, netWorth, capital, membership,
		website, phone, email,
	)
	if err != nil {
		return err
	}
	cuID, _ := res.LastInsertId()

	if err := insertBranches(tx, rng, cuID, p, address, zip); err != nil {
		return err
	}
	if err := insertProductLinks(tx, rng, cuID, productIDs); err != nil {
		return err
	}
	if err := insertCULanguages(tx, rng, cuID); err != nil {
		return err
	}
	if err := insertChannels(tx, rng, cuID, website, phone, email); err != nil {
		return err
	}
	if err := insertCUBadges(tx, rng, cuID, badgeIDs); err != nil {
		return err
	}
	return insertReviews(tx, rng, cuID)
}

// insertBranches cria de 1 a 4 agências. A primeira é a sede, com o mesmo endereço do cadastro.
func insertBranches(tx *sql.Tx, rng *rand.Rand, cuID int64, hq place, hqAddress, hqZip string) error {
	n := 1 + rng.Intn(4)
	for b := 0; b < n; b++ {
		city := hq
		if b > 0 && rng.Float64() < 0.4 {
			// Agência em outra cidade do mesmo estado, se houver.
			if other, ok := otherPlaceInState(rng, hq.State, hq.City); ok {
				city = other
			}
		}
		name := fmt.Sprintf("Agência %s %d", city.City, b+1)
		addr := fmt.Sprintf("%d %s Ave", 100+rng.Intn(9000), streets[rng.Intn(len(streets))])
		zip := fmt.Sprintf("%05d", 10000+rng.Intn(89999))
		lat := city.Lat + (rng.Float64()-0.5)*0.08
		lng := city.Lng + (rng.Float64()-0.5)*0.08
		if b == 0 {
			name = "Sede " + city.City
			addr, zip = hqAddress, hqZip
			lat, lng = city.Lat, city.Lng
		}
		hours := "Seg-Sex 09:00-17:00; Sáb 09:00-13:00"
		if rng.Float64() < 0.3 {
			hours = "Seg-Sex 08:30-18:00; Sáb 09:00-14:00"
		}
		_, err := tx.Exec(`
			INSERT INTO branches (credit_union_id, name, address, city, state, zip, lat, lng, opening_hours, has_atm, has_drive_thru)
			VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
			cuID, name, addr, city.City, city.State, zip, lat, lng, hours,
			boolInt(rng.Float64() < 0.7), boolInt(rng.Float64() < 0.5),
		)
		if err != nil {
			return err
		}
	}
	return nil
}

func otherPlaceInState(rng *rand.Rand, state, exceptCity string) (place, bool) {
	var candidates []place
	for _, pl := range places {
		if pl.State == state && pl.City != exceptCity {
			candidates = append(candidates, pl)
		}
	}
	if len(candidates) == 0 {
		return place{}, false
	}
	return candidates[rng.Intn(len(candidates))], true
}

func insertProductLinks(tx *sql.Tx, rng *rand.Rand, cuID int64, productIDs []int64) error {
	k := 3 + rng.Intn(5)
	for _, idx := range rng.Perm(len(productIDs))[:k] {
		if _, err := tx.Exec(`INSERT INTO credit_union_products (credit_union_id, product_id) VALUES (?,?)`, cuID, productIDs[idx]); err != nil {
			return err
		}
	}
	return nil
}

func insertCULanguages(tx *sql.Tx, rng *rand.Rand, cuID int64) error {
	k := 1 + rng.Intn(4)
	for _, idx := range rng.Perm(len(languageCatalog))[:k] {
		_, err := tx.Exec(`INSERT INTO credit_union_languages (credit_union_id, language_code, bilingual_agents) VALUES (?,?,?)`,
			cuID, languageCatalog[idx].Code, 1+rng.Intn(12))
		if err != nil {
			return err
		}
	}
	return nil
}

func insertChannels(tx *sql.Tx, rng *rand.Rand, cuID int64, website, phone, email string) error {
	for _, kind := range channelKinds {
		if kind != "phone" && rng.Float64() < 0.4 {
			continue
		}
		var label, value, hours string
		switch kind {
		case "phone":
			label, value, hours = "Central de atendimento", phone, "Seg-Sex 08:00-20:00; Sáb 09:00-14:00"
		case "chat":
			label, value, hours = "Chat no site", website+"/chat", "Seg-Sex 09:00-19:00"
		case "mobile_app":
			label, value, hours = "App móvel", "Disponível 24h (mock)", "24/7"
		case "online_banking":
			label, value, hours = "Internet banking", website+"/login", "24/7"
		case "video":
			label, value, hours = "Videoatendimento agendado", email, "Agendamento prévio"
		}
		if _, err := tx.Exec(`INSERT INTO channels (credit_union_id, kind, label, value, hours) VALUES (?,?,?,?,?)`,
			cuID, kind, label, value, hours); err != nil {
			return err
		}
	}
	return nil
}

func insertCUBadges(tx *sql.Tx, rng *rand.Rand, cuID int64, badgeIDs []int64) error {
	k := rng.Intn(3)
	for _, idx := range rng.Perm(len(badgeIDs))[:k] {
		if _, err := tx.Exec(`INSERT INTO credit_union_badges (credit_union_id, badge_id, granted_year) VALUES (?,?,?)`,
			cuID, badgeIDs[idx], 2000+rng.Intn(26)); err != nil {
			return err
		}
	}
	return nil
}

func insertReviews(tx *sql.Tx, rng *rand.Rand, cuID int64) error {
	n := rng.Intn(9)
	sum := 0
	base := time.Date(2024, 1, 1, 0, 0, 0, 0, time.UTC)
	for r := 0; r < n; r++ {
		rating := 1 + rng.Intn(5)
		sum += rating
		date := base.AddDate(0, 0, rng.Intn(900)).Format("2006-01-02")
		if _, err := tx.Exec(`INSERT INTO reviews (credit_union_id, rating, comment, created_at) VALUES (?,?,?,?)`,
			cuID, rating, reviewComments[rng.Intn(len(reviewComments))], date); err != nil {
			return err
		}
	}
	avg := 0.0
	if n > 0 {
		avg = math.Round(float64(sum)/float64(n)*10) / 10
	}
	_, err := tx.Exec(`UPDATE credit_unions SET avg_rating = ?, ratings_count = ? WHERE id = ?`, avg, n, cuID)
	return err
}

func boolInt(b bool) int {
	if b {
		return 1
	}
	return 0
}
