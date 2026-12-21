package seed

// Dados de referência para o gerador. Nomes de cidades e estados são reais
// (domínio público); nomes de instituições, números, contatos e endereços
// são fictícios e marcados como mock.

type place struct {
	City  string
	State string
	Lat   float64
	Lng   float64
}

var places = []place{
	{"Austin", "TX", 30.2672, -97.7431},
	{"Houston", "TX", 29.7604, -95.3698},
	{"San Antonio", "TX", 29.4241, -98.4936},
	{"Dallas", "TX", 32.7767, -96.7970},
	{"Miami", "FL", 25.7617, -80.1918},
	{"Orlando", "FL", 28.5383, -81.3792},
	{"Tampa", "FL", 27.9506, -82.4572},
	{"Los Angeles", "CA", 34.0522, -118.2437},
	{"San Diego", "CA", 32.7157, -117.1611},
	{"Sacramento", "CA", 38.5816, -121.4944},
	{"San Jose", "CA", 37.3382, -121.8863},
	{"Chicago", "IL", 41.8781, -87.6298},
	{"Springfield", "IL", 39.7817, -89.6501},
	{"Phoenix", "AZ", 33.4484, -112.0740},
	{"Tucson", "AZ", 32.2226, -110.9747},
	{"Atlanta", "GA", 33.7490, -84.3880},
	{"Savannah", "GA", 32.0809, -81.0912},
	{"Newark", "NJ", 40.7357, -74.1724},
	{"Trenton", "NJ", 40.2206, -74.7597},
	{"Seattle", "WA", 47.6062, -122.3321},
	{"Spokane", "WA", 47.6588, -117.4260},
	{"Denver", "CO", 39.7392, -104.9903},
	{"Boulder", "CO", 40.0150, -105.2705},
	{"New York", "NY", 40.7128, -74.0060},
	{"Buffalo", "NY", 42.8864, -78.8784},
	{"Boston", "MA", 42.3601, -71.0589},
	{"Worcester", "MA", 42.2626, -71.8023},
	{"Portland", "OR", 45.5152, -122.6784},
	{"Nashville", "TN", 36.1627, -86.7816},
	{"Memphis", "TN", 35.1495, -90.0490},
	{"Charlotte", "NC", 35.2271, -80.8431},
	{"Raleigh", "NC", 35.7796, -78.6382},
	{"Columbus", "OH", 39.9612, -82.9988},
	{"Cleveland", "OH", 41.4993, -81.6944},
	{"Detroit", "MI", 42.3314, -83.0458},
	{"Grand Rapids", "MI", 42.9634, -85.6681},
	{"Minneapolis", "MN", 44.9778, -93.2650},
	{"Milwaukee", "WI", 43.0389, -87.9065},
	{"Las Vegas", "NV", 36.1699, -115.1398},
	{"Salt Lake City", "UT", 40.7608, -111.8910},
	{"Albuquerque", "NM", 35.0844, -106.6504},
	{"Oklahoma City", "OK", 35.4676, -97.5164},
	{"Kansas City", "MO", 39.0997, -94.5786},
	{"St. Louis", "MO", 38.6270, -90.1994},
	{"Louisville", "KY", 38.2527, -85.7585},
	{"Indianapolis", "IN", 39.7684, -86.1581},
	{"Baltimore", "MD", 39.2904, -76.6122},
	{"Richmond", "VA", 37.5407, -77.4360},
	{"Philadelphia", "PA", 39.9526, -75.1652},
	{"Pittsburgh", "PA", 40.4406, -79.9959},
	{"Honolulu", "HI", 21.3069, -157.8583},
	{"Anchorage", "AK", 61.2181, -149.9003},
	{"Omaha", "NE", 41.2565, -95.9345},
	{"Boise", "ID", 43.6150, -116.2023},
}

var nameStems = []string{
	"Riverbend", "Lakeshore", "Pioneer", "Harbor", "Summit", "Prairie",
	"Cedar Valley", "Northstar", "Heritage", "Beacon", "Meridian", "Crossroads",
	"Granite", "Sunrise", "Evergreen", "Liberty", "Keystone", "Bluebird",
	"Ironwood", "Horizon",
}

var nameSuffixes = []string{
	"Community Federal Credit Union",
	"Community Credit Union",
	"Employees Credit Union",
	"Federal Credit Union",
}

var membershipFields = []string{"Community", "Employer", "Community", "Military", "Community", "Association"}

type productTemplate struct {
	Name, Category, Description, FeeInfo string
	APRMin, APRMax                       *float64
}

func f(v float64) *float64 { return &v }

var productCatalog = []productTemplate{
	{"Free Checking", "checking", "Conta corrente sem tarifa mensal com saldo mínimo zero.", "Sem tarifa mensal", nil, nil},
	{"Premium Checking", "checking", "Conta corrente com cashback e benefícios de viagem.", "Tarifa mensal USD 10 (isenta com depósito direto)", nil, nil},
	{"Share Savings", "savings", "Poupança básica com dividendos trimestrais.", "Sem tarifa", f(0.10), f(0.25)},
	{"High-Yield Certificate", "savings", "Certificado de depósito a prazo com taxa fixa.", "Multa por saque antecipado", f(3.90), f(4.75)},
	{"Visa Platinum Card", "card", "Cartão de crédito com cashback em todas as compras.", "Anuidade USD 0", f(13.90), f(18.90)},
	{"Secured Card", "card", "Cartão de crédito com garantia em poupança, ideal para construir histórico.", "Anuidade USD 25", f(17.90), f(17.90)},
	{"Auto Loan", "loan", "Financiamento de veículo novo ou usado.", "Taxa de originação USD 75", f(5.49), f(14.99)},
	{"Home Mortgage", "loan", "Financiamento imobiliário com taxa fixa ou variável.", "Custos de fechamento variam", f(6.10), f(7.35)},
	{"Personal Loan", "loan", "Empréstimo pessoal sem garantia.", "Sem taxa de originação", f(8.99), f(17.99)},
	{"Online & Mobile Banking", "digital", "Acesso a contas pelo app e pelo site, com transferências.", "Sem tarifa", nil, nil},
	{"Bill Pay", "digital", "Pagamento de contas recorrentes pelo app.", "Sem tarifa", nil, nil},
}

type languageRef struct {
	Code, Name string
}

var languageCatalog = []languageRef{
	{"es", "Espanhol"},
	{"zh", "Chinês"},
	{"vi", "Vietnamita"},
	{"ko", "Coreano"},
	{"tl", "Tagalo"},
	{"ar", "Árabe"},
	{"fr", "Francês"},
	{"pt", "Português"},
	{"hi", "Hindi"},
	{"ru", "Russo"},
}

type badgeRef struct {
	Code, Name, Description string
}

var badgeCatalog = []badgeRef{
	{"CDFI", "CDFI certificado", "Instituição financeira de desenvolvimento comunitário certificada pelo Tesouro dos EUA (mock)."},
	{"FINLIT", "Educação financeira", "Oferece programas gratuitos de educação financeira (mock)."},
	{"DIGITAL", "Excelência digital", "Pontuação alta em canais digitais (mock)."},
	{"SMALLBIZ", "Crédito para pequenos negócios", "Programa ativo de empréstimos para pequenos negócios (mock)."},
}

var channelKinds = []string{"phone", "chat", "mobile_app", "online_banking", "video"}

var reviewComments = []string{
	"Atendimento rápido e cordial.",
	"Equipe bilíngue ajudou muito no meu financiamento.",
	"App funciona bem, mas o suporte demorou um pouco.",
	"Taxas claras e sem surpresas.",
	"Agência limpa e funcionários atenciosos.",
	"Processo de abertura de conta simples.",
	"Poderiam ter mais horários aos sábados.",
	"Ótima experiência com o cartão de crédito.",
}
