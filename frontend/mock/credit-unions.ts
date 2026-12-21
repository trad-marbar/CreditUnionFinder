export interface SampleCreditUnion {
  id: number
  name: string
  charter_code: string
  membership_field: string
  hq_city: string
  hq_state: string
  total_assets: number
  members_count: number
  avg_rating: number
  ratings_count: number
  languages: string[]
}

type Seed = [
  name: string,
  city: string,
  state: string,
  totalAssets: number,
  members: number,
  branches: number,
  websiteHost: string | null,
]

// Every institution, figure, and .example domain below is fictional demo data.
// The final two seed columns are reserved for future demo detail/branch views and are not
// included in the summary payload consumed by the directory cards.
const seeds: Seed[] = [
  ['Acorn & Elm Credit Union', 'Asheville', 'NC', 84_500_000, 9_320, 3, 'acorn-elm'],
  ['Alder Creek Community Credit Union', 'Bend', 'OR', 268_400_000, 21_750, 6, 'alder-creek'],
  ['Amber Field Credit Union', 'Wichita', 'KS', 47_900_000, 5_840, 2, 'amber-field'],
  ['Anchor & Pine Credit Union', 'Duluth', 'MN', 612_000_000, 38_400, 9, 'anchor-pine'],
  ['Aspen Ridge Credit Union', 'Boulder', 'CO', 1_860_000_000, 94_600, 16, 'aspen-ridge'],
  ['Bayberry Community Credit Union', 'Portland', 'ME', 142_500_000, 13_280, 4, 'bayberry'],
  ['Beacon Harbor Credit Union', 'New Bedford', 'MA', 478_000_000, 33_900, 8, 'beacon-harbor'],
  ['Bellwether Workers Credit Union', 'Columbus', 'OH', 735_000_000, 52_300, 11, 'bellwether'],
  ['Birchwood Mutual Credit Union', 'Burlington', 'VT', 96_500_000, 10_150, 3, null],
  ['Blue Heron Credit Union', 'Savannah', 'GA', 324_000_000, 24_800, 6, 'blue-heron'],
  ['Bluebird Community Credit Union', 'Madison', 'WI', 519_000_000, 41_200, 7, 'bluebird'],
  ['Briarwood Teachers Credit Union', 'Little Rock', 'AR', 188_000_000, 15_640, 5, 'briarwood'],
  ['Cactus Bloom Credit Union', 'Tucson', 'AZ', 73_200_000, 8_410, 3, 'cactus-bloom'],
  ['Canyonlight Credit Union', 'Flagstaff', 'AZ', 164_000_000, 14_900, 4, null],
  ['Cedar & Main Credit Union', 'Chattanooga', 'TN', 405_000_000, 31_250, 7, 'cedar-main'],
  ['Cherrystone Credit Union', 'Traverse City', 'MI', 88_750_000, 9_860, 3, 'cherrystone'],
  ['Clearwater Harbor Credit Union', 'Clearwater', 'FL', 1_275_000_000, 78_300, 15, 'clearwater-harbor'],
  ['Cloud Peak Community Credit Union', 'Sheridan', 'WY', 39_600_000, 4_720, 2, null],
  ['Copper Kettle Credit Union', 'Butte', 'MT', 58_300_000, 6_490, 2, 'copper-kettle'],
  ['Cottonwood Grove Credit Union', 'Santa Fe', 'NM', 121_000_000, 11_870, 3, 'cottonwood-grove'],
  ['Cranberry Coast Credit Union', 'Plymouth', 'MA', 286_000_000, 22_300, 5, 'cranberry-coast'],
  ['Desert Sage Credit Union', 'Las Vegas', 'NV', 356_000_000, 29_400, 6, 'desert-sage'],
  ['Driftwood Community Credit Union', 'Corpus Christi', 'TX', 198_000_000, 17_800, 5, null],
  ['Elm Street Workers Credit Union', 'Manchester', 'NH', 247_500_000, 20_600, 4, 'elm-street'],
  ['Evergreen Trades Credit Union', 'Spokane', 'WA', 563_000_000, 47_100, 9, 'evergreen-trades'],
  ['Fiddlehead Credit Union', 'Montpelier', 'VT', 111_000_000, 10_870, 2, 'fiddlehead'],
  ['Foxglove Community Credit Union', 'Eugene', 'OR', 71_400_000, 8_050, 3, null],
  ['Goldenrod Credit Union', 'Des Moines', 'IA', 93_000_000, 10_920, 4, 'goldenrod'],
  ['Granite Ledger Credit Union', 'Concord', 'NH', 1_180_000_000, 74_500, 14, 'granite-ledger'],
  ['Harborlight Community Credit Union', 'Portland', 'ME', 1_425_000_000, 86_420, 14, 'harborlight'],
  ['Harvest Moon Credit Union', 'Lincoln', 'NE', 159_000_000, 15_300, 4, 'harvest-moon'],
  ['Hearthstone Neighbors Credit Union', 'Providence', 'RI', 307_000_000, 26_750, 6, 'hearthstone-neighbors'],
  ['Hemlock & Honey Credit Union', 'Morgantown', 'WV', 66_800_000, 7_340, 2, null],
  ['Indigo Bay Credit Union', 'Charleston', 'SC', 438_000_000, 34_200, 8, 'indigo-bay'],
  ['Ironwood Community Credit Union', 'Marquette', 'MI', 79_900_000, 9_110, 3, 'ironwood'],
  ['Juniper Junction Credit Union', 'Boise', 'ID', 221_000_000, 19_600, 5, 'juniper-junction'],
  ['Kestrel Credit Union', 'Bozeman', 'MT', 134_000_000, 12_880, 3, 'kestrel'],
  ['Lantern Light Credit Union', 'Louisville', 'KY', 384_000_000, 30_750, 7, 'lantern-light'],
  ['Larkspur Community Credit Union', 'Fort Collins', 'CO', 298_000_000, 24_950, 5, 'larkspur'],
  ['Lighthouse Workers Credit Union', 'Rockland', 'ME', 575_000_000, 44_100, 8, 'lighthouse-workers'],
  ['Maple & Main Credit Union', 'Lancaster', 'PA', 91_200_000, 9_640, 3, 'maple-main'],
  ['Marigold Community Credit Union', 'Santa Rosa', 'CA', 69_500_000, 7_820, 2, 'marigold'],
  ['Meadowlark Credit Union', 'Sioux Falls', 'SD', 148_000_000, 14_250, 4, 'meadowlark'],
  ['Moonrise Community Credit Union', 'Albuquerque', 'NM', 84_000_000, 8_980, 3, null],
  ['Northstar Neighbors Credit Union', 'Minneapolis', 'MN', 2_480_000_000, 138_000, 21, 'northstar-neighbors'],
  ['Oakhaven Credit Union', 'Raleigh', 'NC', 512_000_000, 40_700, 9, 'oakhaven'],
  ['Orchard Common Credit Union', 'Yakima', 'WA', 176_000_000, 16_200, 4, 'orchard-common'],
  ['Otter Creek Community Credit Union', 'Middlebury', 'VT', 102_000_000, 9_720, 3, 'otter-creek'],
  ['Pacific Lantern Credit Union', 'San Luis Obispo', 'CA', 765_000_000, 55_800, 11, 'pacific-lantern'],
  ['Palmetto Grove Credit Union', 'Greenville', 'SC', 235_000_000, 20_150, 5, 'palmetto-grove'],
  ['Paper Birch Credit Union', 'Anchorage', 'AK', 64_000_000, 7_050, 2, 'paper-birch'],
  ['Peachtree Commons Credit Union', 'Athens', 'GA', 141_000_000, 13_400, 4, 'peachtree-commons'],
  ['Pecan Square Credit Union', 'Austin', 'TX', 1_640_000_000, 91_300, 17, 'pecan-square'],
  ['Pinecrest Employees Credit Union', 'Knoxville', 'TN', 340_000_000, 28_600, 6, 'pinecrest-employees'],
  ['Prairie Wind Credit Union', 'Fargo', 'ND', 129_000_000, 12_450, 4, 'prairie-wind'],
  ['Redwood Lantern Credit Union', 'Eureka', 'CA', 58_500_000, 6_730, 2, null],
  ['Riverbend Workers Credit Union', 'Baton Rouge', 'LA', 1_120_000_000, 69_300, 13, 'riverbend-workers'],
  ['Saltbox Community Credit Union', 'Portsmouth', 'NH', 154_000_000, 14_050, 4, 'saltbox'],
  ['Sandpiper Credit Union', 'Mobile', 'AL', 207_000_000, 17_900, 4, 'sandpiper'],
  ['Sierra Foothills Credit Union', 'Sacramento', 'CA', 625_000_000, 41_050, 8, 'sierra-foothills'],
  ['Silver Maple Credit Union', 'Green Bay', 'WI', 365_000_000, 29_950, 6, 'silver-maple'],
  ['Tupelo & Tide Credit Union', 'Mobile', 'AL', 97_800_000, 10_480, 3, null],
  ['Wayfinder Community Credit Union', 'Oklahoma City', 'OK', 449_000_000, 35_600, 8, 'wayfinder'],
  ['Wildflower Workers Credit Union', 'Tulsa', 'OK', 698_000_000, 48_700, 10, 'wildflower-workers'],
]

const membershipFields = ['Community', 'Community', 'Employer', 'Community', 'Military', 'Association']
const languageSets = [
  ['es'],
  ['es', 'vi'],
  ['zh', 'ko'],
  ['fr', 'pt'],
  ['tl', 'ar'],
  ['hi', 'ru'],
  [],
  ['es', 'pt', 'fr'],
]

export const sampleCreditUnions: SampleCreditUnion[] = seeds.map(
  ([name, city, state, total_assets, members_count], index) => {
    const id = 41001 + index
    return {
      id,
      name,
      charter_code: `MOCK-${id}`,
      membership_field: membershipFields[index % membershipFields.length] ?? 'Community',
      hq_city: city,
      hq_state: state,
      total_assets,
      members_count,
      avg_rating: Number((3.7 + ((index * 7) % 12) / 10).toFixed(1)),
      ratings_count: 18 + ((index * 13) % 140),
      languages: [...(languageSets[index % languageSets.length] ?? [])],
    }
  },
)
