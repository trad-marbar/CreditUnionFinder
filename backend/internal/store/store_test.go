package store

import (
	"context"
	"database/sql"
	"errors"
	"path/filepath"
	"testing"

	"creditunionfinder/internal/db"
	"creditunionfinder/internal/seed"
)

// newTestStore cria um SQLite temporário com seed pequeno e determinístico.
func newTestStore(t *testing.T) (*Store, *sql.DB) {
	t.Helper()
	conn, err := db.Open(filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatalf("open: %v", err)
	}
	t.Cleanup(func() { conn.Close() })
	if err := seed.Populate(conn, seed.Options{Seed: 7, CreditUnions: 30}); err != nil {
		t.Fatalf("seed: %v", err)
	}
	return New(conn), conn
}

func TestListPaginationAndTotal(t *testing.T) {
	s, _ := newTestStore(t)
	ctx := context.Background()

	all, err := s.List(ctx, ListFilter{Sort: "name", Limit: 1000})
	if err != nil {
		t.Fatal(err)
	}
	if all.Total != 30 || len(all.Items) != 30 {
		t.Fatalf("esperava 30 itens, veio total=%d itens=%d", all.Total, len(all.Items))
	}

	page2, err := s.List(ctx, ListFilter{Sort: "name", Limit: 10, Offset: 10})
	if err != nil {
		t.Fatal(err)
	}
	if len(page2.Items) != 10 || page2.Items[0].ID != all.Items[10].ID {
		t.Fatalf("paginação incorreta na página 2")
	}
}

func TestListFiltersAreCombined(t *testing.T) {
	s, _ := newTestStore(t)
	ctx := context.Background()

	res, err := s.List(ctx, ListFilter{Sort: "name", Limit: 1000, MinRating: ptr(0.0)})
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Items) == 0 {
		t.Fatal("seed não gerou credit unions")
	}
	state := res.Items[0].HQState

	filtered, err := s.List(ctx, ListFilter{State: state, Sort: "name", Limit: 1000})
	if err != nil {
		t.Fatal(err)
	}
	for _, cu := range filtered.Items {
		if cu.HQState != state {
			t.Fatalf("filtro de estado vazou: %s", cu.HQState)
		}
	}
}

func TestListLanguageFilterUsesJoin(t *testing.T) {
	s, _ := newTestStore(t)
	ctx := context.Background()

	res, err := s.List(ctx, ListFilter{Language: "es", Sort: "name", Limit: 1000})
	if err != nil {
		t.Fatal(err)
	}
	for _, cu := range res.Items {
		found := false
		for _, l := range cu.Languages {
			if l == "es" {
				found = true
			}
		}
		if !found {
			t.Fatalf("%s não atende espanhol mas veio no filtro", cu.Name)
		}
	}
}

func TestSortByAssetsDescending(t *testing.T) {
	s, _ := newTestStore(t)
	res, err := s.List(context.Background(), ListFilter{Sort: "-total_assets", Limit: 1000})
	if err != nil {
		t.Fatal(err)
	}
	for i := 1; i < len(res.Items); i++ {
		if res.Items[i-1].TotalAssets < res.Items[i].TotalAssets {
			t.Fatal("ordenação por ativos não está decrescente")
		}
	}
}

func TestNearFilterComputesDistance(t *testing.T) {
	s, _ := newTestStore(t)
	ctx := context.Background()

	res, err := s.List(ctx, ListFilter{
		Sort:  "distance",
		Limit: 1000,
		Near:  &Near{Lat: 39.7392, Lng: -104.9903, RadiusKm: 2000}, // Denver
	})
	if err != nil {
		t.Fatal(err)
	}
	for i, cu := range res.Items {
		if cu.DistanceKm == nil {
			t.Fatalf("distância ausente em %s", cu.Name)
		}
		if *cu.DistanceKm > 2000 {
			t.Fatalf("item fora do raio: %v km", *cu.DistanceKm)
		}
		if i > 0 && *res.Items[i-1].DistanceKm > *cu.DistanceKm {
			t.Fatal("ordenação por distância incorreta")
		}
	}
}

func TestHaversineKnownDistance(t *testing.T) {
	// Nova York → Los Angeles ≈ 3936 km
	d := HaversineKm(40.7128, -74.0060, 34.0522, -118.2437)
	if d < 3900 || d > 3970 {
		t.Fatalf("distância NY-LA fora do esperado: %.1f km", d)
	}
}

func TestGetDetailIncludesRichData(t *testing.T) {
	s, conn := newTestStore(t)
	ctx := context.Background()

	var id int64
	if err := conn.QueryRow(`SELECT id FROM credit_unions ORDER BY id LIMIT 1`).Scan(&id); err != nil {
		t.Fatal(err)
	}
	d, err := s.GetDetail(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	if len(d.Branches) == 0 {
		t.Error("detalhe sem agências")
	}
	if len(d.Products) == 0 {
		t.Error("detalhe sem produtos")
	}
	if len(d.Languages) == 0 {
		t.Error("detalhe sem idiomas")
	}
	if len(d.Channels) == 0 {
		t.Error("detalhe sem canais")
	}
	if d.Financials.TotalAssets <= 0 {
		t.Error("ativos zerados")
	}
	if !d.IsMock {
		t.Error("registro mock deveria estar marcado como mock")
	}
}

func TestNotFound(t *testing.T) {
	s, _ := newTestStore(t)
	ctx := context.Background()

	if _, err := s.GetDetail(ctx, 999999); !errors.Is(err, ErrNotFound) {
		t.Fatalf("esperava ErrNotFound, veio %v", err)
	}
	if _, err := s.ListBranches(ctx, 999999, "", ""); !errors.Is(err, ErrNotFound) {
		t.Fatalf("esperava ErrNotFound em branches, veio %v", err)
	}
}

func TestFacetsHaveCounts(t *testing.T) {
	s, _ := newTestStore(t)
	f, err := s.Facets(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if len(f.States) == 0 || len(f.Languages) == 0 || len(f.ProductCategories) == 0 {
		t.Fatal("facets vazios")
	}
	if f.AssetRange.Max <= f.AssetRange.Min {
		t.Fatal("faixa de ativos inválida")
	}
}

func TestEscapeLikeTreatsWildcardsAsLiteral(t *testing.T) {
	if got := escapeLike("50%_off"); got != `50\%\_off` {
		t.Fatalf("escapeLike = %q", got)
	}
}

func ptr[T any](v T) *T { return &v }
