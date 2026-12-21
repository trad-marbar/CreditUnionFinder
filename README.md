# Credit Union Finder — API em Go

API REST para listar, filtrar e detalhar credit unions. Usa um banco SQLite **mock** (dados fictícios gerados por seed) que simula um banco real. O front-end (React + TypeScript + Vite) fica em [`frontend/`](#front-end); o contrato está em [`contracts/openapi.yaml`](contracts/openapi.yaml).

> Todos os nomes de instituições, números, contatos e endereços são **fictícios**. Cidades e estados são reais, apenas como base geográfica.

## Pré-requisitos

- Go 1.22 ou superior (testado com Go 1.26).
- Nenhum servidor de banco: o SQLite é um arquivo local.

## Como rodar

Todos os comandos abaixo rodam dentro da pasta `backend/`. Primeiro, entre nela:

```powershell
cd backend
```

1. Gere o banco mock (cria `data/creditunions.db` com 80 credit unions):

   ```powershell
   go run ./cmd/seed
   ```

2. Suba a API em `http://127.0.0.1:8080`:

   ```powershell
   go run ./cmd/server
   ```

3. Teste:

   ```powershell
   curl "http://127.0.0.1:8080/api/v1/health"
   ```

4. Rode os testes:

   ```powershell
   go test ./...
   ```

## Variáveis de ambiente (servidor)

| Variável        | Padrão                    | Para que serve                                              |
|-----------------|---------------------------|-------------------------------------------------------------|
| `PORT`          | `8080`                    | Porta local                                                 |
| `DB_PATH`       | `data/creditunions.db`    | Arquivo SQLite                                              |
| `CORS_ORIGINS`  | vazio (CORS desligado)    | Origens liberadas, separadas por vírgula, ex.: `http://localhost:5173` |
| `OPENAPI_PATH`  | `../contracts/openapi.yaml` | Arquivo servido em `/openapi.yaml` (relativo a `backend/`)  |
| `APP_VERSION`   | `0.1.0`                   | Versão reportada em `/api/v1/health`                        |

O servidor escuta só em `127.0.0.1`. Para expor em outra máquina, é preciso decidir isso antes (hoje não há autenticação).

## Opções do seed

```powershell
go run ./cmd/seed -n 60 -seed 42 -db data/creditunions.db
```

Mesmo `-seed` gera sempre os mesmos dados.

## Endpoints

| Método | Caminho                                  | Descrição                                |
|--------|------------------------------------------|------------------------------------------|
| GET    | `/api/v1/health`                         | Status e versão                          |
| GET    | `/api/v1/credit-unions`                  | Lista paginada com filtros               |
| GET    | `/api/v1/credit-unions/{id}`             | Cadastro completo                        |
| GET    | `/api/v1/credit-unions/{id}/branches`    | Agências (filtro `state`, `city`)        |
| GET    | `/api/v1/facets`                         | Valores e contagens para montar filtros  |
| GET    | `/openapi.yaml`                          | Contrato da API                          |

### Filtros de `/api/v1/credit-unions`

| Parâmetro          | Exemplo        | Observação                                             |
|--------------------|----------------|--------------------------------------------------------|
| `q`                | `riverbend`    | Busca por nome ou cidade da sede                       |
| `state`            | `TX`           | Estado da sede                                         |
| `city`             | `Austin`       | Cidade da sede                                         |
| `language`         | `es`           | Idioma atendido (ISO 639-1)                            |
| `product_category` | `loan`         | `checking`, `savings`, `card`, `loan`, `digital`       |
| `membership_field` | `Community`    | Campo de associação                                    |
| `min_assets`       | `100000000`    | Ativos mínimos (USD)                                   |
| `max_assets`       | `5000000000`   | Ativos máximos (USD)                                   |
| `min_rating`       | `4`            | Nota média mínima (0 a 5)                              |
| `lat`, `lng`, `radius_km` | `32.78`, `-96.8`, `150` | Busca por proximidade; devem vir juntos; inclui `distance_km` |
| `sort`             | `-total_assets`| `name`, `-total_assets`, `-avg_rating`, `distance`     |
| `page`, `per_page` | `1`, `20`      | `per_page` máximo 100                                  |

Parâmetros desconhecidos retornam `400`.

## Exemplos

```powershell
curl "http://127.0.0.1:8080/api/v1/credit-unions?state=TX&min_rating=4&sort=-total_assets"
curl "http://127.0.0.1:8080/api/v1/credit-unions?language=es&product_category=loan&per_page=10"
curl "http://127.0.0.1:8080/api/v1/credit-unions?lat=32.78&lng=-96.8&radius_km=150&sort=distance"
curl "http://127.0.0.1:8080/api/v1/credit-unions/1"
curl "http://127.0.0.1:8080/api/v1/credit-unions/1/branches?state=TX"
curl "http://127.0.0.1:8080/api/v1/facets"
```

### Formato de erro

```json
{
  "error": {
    "code": "invalid_parameters",
    "message": "Há parâmetros inválidos.",
    "details": { "per_page": "deve estar entre 1 e 100" }
  }
}
```

Códigos: `invalid_parameters` (400), `not_found` (404), `internal_error` (500), `timeout` (503).

## Front-end

Lista de credit unions com busca por nome ou cidade, filtro por estado (vindo de `/api/v1/facets`), filtro por faixa de ativos, paginação numerada, estado vazio, loading e erro com "Try again". Os filtros ficam na URL, então qualquer busca pode ser compartilhada.

Requisitos: Node 22.12 ou superior. Comandos rodam dentro de `frontend/`:

```bash
cd frontend
npm ci
```

| Modo | Comando | O que acontece |
| --- | --- | --- |
| Demo (sem backend) | `npm run dev` | Mock local no próprio Vite, com o banner `Demo data` |
| Integrado com a API Go | `VITE_DEMO_MODE=false VITE_API_PROXY_TARGET=http://127.0.0.1:8080 npm run dev` | Vite repassa `/api` para o backend, sem mock e sem banner |
| Build de produção | `npm run build` | Sempre chama `VITE_API_BASE_URL` (padrão `/api`); se a API não responder, mostra o estado de erro |

Para o modo integrado, suba antes a API (`go run ./cmd/seed` e `go run ./cmd/server` em `backend/`). Como o Vite faz proxy, não é preciso configurar `CORS_ORIGINS`.

Endpoints usados pelo front: `GET /api/v1/credit-unions` com `q`, `state`, `min_assets`, `max_assets`, `sort=name`, `page` e `per_page=9`, e `GET /api/v1/facets` (se falhar, o front usa a lista fixa de estados).

Qualidade:

```bash
npm run typecheck
npm run lint
npm run test        # Vitest: unidade e componentes
npm run test:e2e    # Playwright: layout 360/768/1440 px, acessibilidade (axe) e produção sem dados demo
```

A especificação, o design e as tarefas (metodologia `tlc-spec-driven` do Tech Leads Club) estão em `.specs/`.

## Estrutura

```
backend/
  cmd/server        servidor HTTP
  cmd/seed          gera o banco mock
  internal/config   variáveis de ambiente
  internal/db       abertura do SQLite e migrations (embutidas)
  internal/seed     gerador determinístico de dados mock
  internal/store    consultas SQL (sempre com parâmetros)
  internal/service  validação de filtros e paginação
  internal/httpapi  rotas, middlewares e respostas JSON
  internal/model    estruturas de domínio
  data/             banco SQLite local (ignorado pelo Git)
contracts/
  openapi.yaml      contrato da API (usado pelo back e pelo front)
frontend/           front-end React + TypeScript (Vite)
```

## Segurança (estado atual)

- Consultas usam placeholders `?`; a ordenação usa whitelist. Nenhum texto do usuário entra no SQL.
- Respostas trazem `X-Content-Type-Options`, `Content-Security-Policy`, `Cache-Control: no-store`.
- Erros internos retornam mensagem genérica; o detalhe vai só para o log.
- **Ainda não há**: autenticação, limite de requisições por cliente e deploy. Esta versão é para desenvolvimento local com dados mock.
