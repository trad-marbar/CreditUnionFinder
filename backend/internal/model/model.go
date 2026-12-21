// Package model define as estruturas de domínio expostas pela API.
package model

type CreditUnion struct {
	ID              int64      `json:"id"`
	Name            string     `json:"name"`
	CharterCode     string     `json:"charter_code"`
	FoundedYear     int        `json:"founded_year"`
	Description     string     `json:"description"`
	MembershipField string     `json:"membership_field"`
	HQ              Address    `json:"headquarters"`
	Location        LatLng     `json:"location"`
	Financials      Financials `json:"financials"`
	Contact         Contact    `json:"contact"`
	Rating          Rating     `json:"rating"`
	IsMock          bool       `json:"is_mock"`
}

// CreditUnionSummary é a forma usada na listagem (campos leves).
type CreditUnionSummary struct {
	ID              int64    `json:"id"`
	Name            string   `json:"name"`
	CharterCode     string   `json:"charter_code"`
	MembershipField string   `json:"membership_field"`
	HQCity          string   `json:"hq_city"`
	HQState         string   `json:"hq_state"`
	Location        LatLng   `json:"location"`
	TotalAssets     int64    `json:"total_assets"`
	MembersCount    int64    `json:"members_count"`
	AvgRating       float64  `json:"avg_rating"`
	RatingsCount    int      `json:"ratings_count"`
	Languages       []string `json:"languages"`
	DistanceKm      *float64 `json:"distance_km,omitempty"`
}

type Address struct {
	Street string `json:"street"`
	City   string `json:"city"`
	State  string `json:"state"`
	Zip    string `json:"zip"`
}

type LatLng struct {
	Lat float64 `json:"lat"`
	Lng float64 `json:"lng"`
}

type Financials struct {
	TotalAssets  int64   `json:"total_assets"`
	MembersCount int64   `json:"members_count"`
	Deposits     int64   `json:"deposits"`
	Loans        int64   `json:"loans"`
	NetWorth     int64   `json:"net_worth"`
	CapitalRatio float64 `json:"capital_ratio"`
}

type Contact struct {
	Website string `json:"website"`
	Phone   string `json:"phone"`
	Email   string `json:"email"`
}

type Rating struct {
	Average float64 `json:"average"`
	Count   int     `json:"count"`
}

type Branch struct {
	ID            int64   `json:"id"`
	CreditUnionID int64   `json:"credit_union_id"`
	Name          string  `json:"name"`
	Address       Address `json:"address"`
	Location      LatLng  `json:"location"`
	OpeningHours  string  `json:"opening_hours"`
	HasATM        bool    `json:"has_atm"`
	HasDriveThru  bool    `json:"has_drive_thru"`
}

type Product struct {
	ID          int64    `json:"id"`
	Name        string   `json:"name"`
	Category    string   `json:"category"`
	Description string   `json:"description"`
	APRMin      *float64 `json:"apr_min,omitempty"`
	APRMax      *float64 `json:"apr_max,omitempty"`
	FeeInfo     string   `json:"fee_info"`
}

type Language struct {
	Code            string `json:"code"`
	Name            string `json:"name"`
	BilingualAgents int    `json:"bilingual_agents"`
}

type Channel struct {
	Kind  string `json:"kind"`
	Label string `json:"label"`
	Value string `json:"value"`
	Hours string `json:"hours"`
}

type Badge struct {
	Code        string `json:"code"`
	Name        string `json:"name"`
	Description string `json:"description"`
	GrantedYear int    `json:"granted_year"`
}

type Review struct {
	Rating    int    `json:"rating"`
	Comment   string `json:"comment"`
	CreatedAt string `json:"created_at"`
}

// CreditUnionDetail agrega tudo que o detalhe precisa.
type CreditUnionDetail struct {
	CreditUnion
	Branches  []Branch   `json:"branches"`
	Products  []Product  `json:"products"`
	Languages []Language `json:"languages"`
	Channels  []Channel  `json:"channels"`
	Badges    []Badge    `json:"badges"`
	Reviews   []Review   `json:"reviews"`
}

type FacetValue struct {
	Value string `json:"value"`
	Label string `json:"label,omitempty"`
	Count int    `json:"count"`
}

type Facets struct {
	States            []FacetValue `json:"states"`
	Languages         []FacetValue `json:"languages"`
	ProductCategories []FacetValue `json:"product_categories"`
	MembershipFields  []FacetValue `json:"membership_fields"`
	AssetRange        AssetRange   `json:"asset_range"`
}

type AssetRange struct {
	Min int64 `json:"min"`
	Max int64 `json:"max"`
}
