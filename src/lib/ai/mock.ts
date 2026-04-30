import type { DestinationResult, TripInputData } from "@/types/trip";
import { calcTripFitScore } from "@/lib/scoring/engine";
import { calculateBudget } from "@/lib/budget/engine";
import { enrichDestinationWithConfidence } from "@/lib/trip-confidence";

// ─── Country-specific mock destinations (all 77 supported countries) ──

interface MockDest {
  slug: string;
  name: string;
  country: string;
  continent: string;
  costIndex: number;
  safetyIndex: number;
  infrastructureIdx: number;
  bestMonths: string[];
  peakMonths: string[];
  knownFor: string[];
  whyThisDestination: string;
}

function d(
  slug: string, name: string, country: string, continent: string,
  costIndex: number, safetyIndex: number, infrastructureIdx: number,
  bestMonths: string[], peakMonths: string[],
  knownFor: string[], whyThisDestination: string
): MockDest {
  return { slug, name, country, continent, costIndex, safetyIndex, infrastructureIdx, bestMonths, peakMonths, knownFor, whyThisDestination };
}

const MOCK_DB: Record<string, MockDest[]> = {
  // ─── Popular Destinations ────────────────────────────
  "Japan": [
    d("tokyo-japan", "Tokyo", "Japan", "Asia", 4, 5, 5, ["march","april","october","november"], ["march","april"], ["food","culture","shopping","technology","temples","nightlife"], "A mesmerizing blend of ultra-modern technology and ancient traditions, with the world's best food scene and impeccable service."),
    d("kyoto-japan", "Kyoto", "Japan", "Asia", 3, 5, 5, ["march","april","october","november"], ["april","november"], ["temples","culture","history","nature","food","art"], "Over 2,000 temples, stunning bamboo groves, and traditional geisha districts make Kyoto Japan's cultural heart."),
    d("osaka-japan", "Osaka", "Japan", "Asia", 3, 5, 5, ["april","may","october","november"], ["march","april"], ["food","nightlife","culture","shopping","adventure","history"], "Japan's kitchen — legendary street food, vibrant nightlife, and a more laid-back vibe than Tokyo."),
  ],
  "France": [
    d("paris-france", "Paris", "France", "Europe", 4, 4, 5, ["april","may","june","september"], ["july","august"], ["art","food","culture","history","shopping","architecture"], "The City of Light dazzles with iconic landmarks, world-class museums, and a food scene that sets the global standard."),
    d("nice-france", "Nice", "France", "Europe", 3, 4, 4, ["may","june","september","october"], ["july","august"], ["beach","food","culture","art","nature","relaxation"], "The jewel of the French Riviera — stunning Mediterranean beaches, vibrant old town, and world-class cuisine."),
    d("lyon-france", "Lyon", "France", "Europe", 3, 4, 4, ["may","june","september","october"], ["july","august"], ["food","culture","history","art","architecture","nightlife"], "France's gastronomic capital with a stunning old town, vibrant food halls, and fewer tourists than Paris."),
  ],
  "Italy": [
    d("rome-italy", "Rome", "Italy", "Europe", 3, 4, 4, ["april","may","september","october"], ["june","july"], ["history","food","art","architecture","culture","museums"], "The Eternal City — walk through 2,500 years of history while enjoying the best pasta, gelato, and espresso on the planet."),
    d("florence-italy", "Florence", "Italy", "Europe", 3, 4, 4, ["april","may","september","october"], ["june","july"], ["art","food","culture","architecture","shopping","history"], "The birthplace of the Renaissance, packed with masterpiece art, Tuscan cuisine, and stunning cathedral views."),
    d("amalfi-italy", "Amalfi Coast", "Italy", "Europe", 4, 4, 3, ["may","june","september","october"], ["july","august"], ["beach","nature","food","relaxation","hiking","photography"], "Dramatic cliffside villages, turquoise waters, and lemon-scented breezes along one of the world's most scenic coastlines."),
  ],
  "Thailand": [
    d("bangkok-thailand", "Bangkok", "Thailand", "Asia", 1, 3, 4, ["november","december","january","february"], ["december","january"], ["food","temples","culture","shopping","nightlife","adventure"], "Bangkok is a sensory feast — ornate temples, floating markets, Michelin-starred street food, and rooftop bars at incredible value."),
    d("chiang-mai-thailand", "Chiang Mai", "Thailand", "Asia", 1, 4, 3, ["november","december","january","february"], ["november","december"], ["culture","temples","nature","food","adventure","hiking"], "A laid-back northern gem with hundreds of temples, cooking classes, ethical elephant sanctuaries, and mountain treks."),
    d("phuket-thailand", "Phuket", "Thailand", "Asia", 2, 3, 3, ["november","december","january","february","march"], ["december","january"], ["beach","adventure","nightlife","nature","food","relaxation"], "Thailand's largest island with stunning beaches, vibrant nightlife, island-hopping day trips, and excellent seafood."),
  ],
  "Spain": [
    d("barcelona-spain", "Barcelona", "Spain", "Europe", 3, 4, 5, ["may","june","september","october"], ["july","august"], ["architecture","food","beach","nightlife","culture","art"], "Gaudí's masterpieces, Mediterranean beaches, world-class tapas, and electric nightlife make Barcelona irresistible."),
    d("madrid-spain", "Madrid", "Spain", "Europe", 3, 4, 5, ["april","may","september","october"], ["july","august"], ["art","food","culture","nightlife","history","museums"], "Spain's vibrant capital — the Prado, tapas crawls through La Latina, and a nightlife scene that doesn't start until midnight."),
    d("seville-spain", "Seville", "Spain", "Europe", 2, 4, 4, ["march","april","october","november"], ["april","may"], ["culture","history","food","flamenco","architecture","festivals"], "Flamenco, tapas, and Moorish architecture under the Andalusian sun — Seville is Spain at its most passionate."),
  ],
  "Greece": [
    d("athens-greece", "Athens", "Greece", "Europe", 2, 4, 4, ["april","may","september","october"], ["july","august"], ["history","culture","food","architecture","museums","nightlife"], "The cradle of Western civilization — the Acropolis, ancient agora, and a vibrant modern food and nightlife scene."),
    d("santorini-greece", "Santorini", "Greece", "Europe", 4, 5, 3, ["may","june","september","october"], ["july","august"], ["beach","photography","relaxation","food","romance","nature"], "Iconic white-and-blue clifftop villages, volcanic beaches, and legendary sunsets over the caldera."),
    d("crete-greece", "Crete", "Greece", "Europe", 2, 4, 3, ["may","june","september","october"], ["july","august"], ["beach","nature","food","history","hiking","culture"], "Greece's largest island — ancient Minoan ruins, dramatic gorges, pristine beaches, and exceptional Cretan cuisine."),
  ],
  "Mexico": [
    d("mexico-city-mexico", "Mexico City", "Mexico", "North America", 2, 3, 3, ["march","april","may","october","november"], ["december","march"], ["food","culture","history","art","architecture","museums"], "One of the world's great cultural capitals with pre-Columbian ruins, world-class museums, and an extraordinary food scene."),
    d("cancun-mexico", "Cancún", "Mexico", "North America", 3, 3, 4, ["december","january","february","march"], ["march","december"], ["beach","adventure","nightlife","nature","relaxation","culture"], "Turquoise Caribbean waters, ancient Mayan ruins, and vibrant nightlife — the ultimate beach and culture combo."),
    d("oaxaca-mexico", "Oaxaca", "Mexico", "North America", 1, 4, 3, ["october","november","march","april"], ["october","november"], ["food","culture","art","history","nature","festivals"], "Mexico's culinary capital with indigenous culture, mezcal distilleries, colorful markets, and Day of the Dead celebrations."),
  ],
  "Portugal": [
    d("lisbon-portugal", "Lisbon", "Portugal", "Europe", 3, 4, 4, ["april","may","june","september","october"], ["july","august"], ["culture","food","history","nightlife","beach","architecture"], "Lisbon offers historic charm, world-class cuisine, and vibrant nightlife at prices well below Western European averages."),
    d("porto-portugal", "Porto", "Portugal", "Europe", 2, 5, 4, ["may","june","september","october"], ["july","august"], ["food","culture","history","architecture","wine","nature"], "Port wine cellars, azulejo-tiled buildings, and riverside dining — Porto is Portugal's charming northern gem."),
    d("algarve-portugal", "Algarve", "Portugal", "Europe", 2, 5, 3, ["may","june","september","october"], ["july","august"], ["beach","nature","relaxation","food","hiking","adventure"], "Dramatic sea caves, golden cliffs, and stunning beaches make the Algarve one of Europe's top coastal destinations."),
  ],
  "Turkey": [
    d("istanbul-turkey", "Istanbul", "Turkey", "Europe", 2, 3, 4, ["april","may","september","october"], ["july","august"], ["history","food","culture","architecture","shopping","art"], "Where East meets West — Byzantine basilicas, Ottoman mosques, bustling bazaars, and a legendary food scene spanning two continents."),
    d("cappadocia-turkey", "Cappadocia", "Turkey", "Asia", 2, 4, 3, ["april","may","september","october"], ["july","august"], ["nature","adventure","photography","history","culture","hiking"], "Surreal fairy chimneys, hot air balloon rides at sunrise, and ancient cave dwellings carved into volcanic rock."),
    d("antalya-turkey", "Antalya", "Turkey", "Europe", 2, 4, 4, ["may","june","september","october"], ["july","august"], ["beach","history","nature","food","relaxation","adventure"], "The Turkish Riviera — turquoise coast, ancient Lycian ruins, and all-inclusive resorts at remarkable value."),
  ],
  "Indonesia": [
    d("bali-indonesia", "Bali", "Indonesia", "Asia", 1, 3, 3, ["april","may","september","october"], ["july","august"], ["beach","culture","temples","nature","food","adventure"], "Mystical temples, terraced rice paddies, world-class surf breaks, and a spiritual vibe that draws travelers back again and again."),
    d("yogyakarta-indonesia", "Yogyakarta", "Indonesia", "Asia", 1, 3, 3, ["may","june","september","october"], ["july","august"], ["culture","temples","history","art","food","nature"], "Java's cultural heart — home to Borobudur and Prambanan temples, batik workshops, and incredible Javanese cuisine."),
    d("komodo-indonesia", "Komodo & Flores", "Indonesia", "Asia", 2, 3, 2, ["april","may","september","october"], ["july","august"], ["nature","adventure","beach","diving","wildlife","hiking"], "Komodo dragons, pink beaches, world-class diving, and one of Indonesia's most spectacular landscapes."),
  ],
  "United States": [
    d("new-york-usa", "New York City", "United States", "North America", 5, 4, 5, ["april","may","september","october"], ["december","july"], ["culture","food","shopping","nightlife","art","museums"], "The city that never sleeps offers world-class museums, iconic landmarks, and an unmatched food scene spanning every cuisine on Earth."),
    d("san-francisco-usa", "San Francisco", "United States", "North America", 5, 4, 5, ["september","october","may","june"], ["july","august"], ["culture","food","nature","hiking","art","history"], "From the Golden Gate Bridge to Fisherman's Wharf, SF blends stunning natural beauty with innovative cuisine and a thriving arts scene."),
    d("new-orleans-usa", "New Orleans", "United States", "North America", 3, 3, 4, ["february","march","october","november"], ["february","march"], ["food","music","culture","nightlife","history","festivals"], "Jazz, Cajun cuisine, and French Quarter charm make NOLA one of America's most vibrant and unique cultural destinations."),
  ],
  "Australia": [
    d("sydney-australia", "Sydney", "Australia", "Oceania", 4, 5, 5, ["september","october","november","march"], ["december","january"], ["beach","culture","food","nature","adventure","nightlife"], "The iconic Opera House, stunning harbor, golden beaches, and one of the world's most multicultural food scenes."),
    d("melbourne-australia", "Melbourne", "Australia", "Oceania", 4, 5, 5, ["march","april","november","december"], ["december","january"], ["food","culture","art","coffee","nightlife","shopping"], "Australia's cultural capital — hidden laneway cafés, world-class street art, sporting events, and the best coffee scene outside Italy."),
    d("cairns-australia", "Cairns", "Australia", "Oceania", 3, 5, 4, ["june","july","august","september"], ["july","august"], ["nature","adventure","beach","diving","hiking","wildlife"], "Gateway to the Great Barrier Reef and Daintree Rainforest — snorkeling, wildlife encounters, and tropical adventures."),
  ],

  // ─── Europe ──────────────────────────────────────────
  "United Kingdom": [
    d("london-uk", "London", "United Kingdom", "Europe", 5, 4, 5, ["may","june","september"], ["july","august"], ["culture","history","museums","food","shopping","nightlife"], "A global capital with world-class museums (many free!), royal palaces, diverse food, and cutting-edge theater."),
    d("edinburgh-uk", "Edinburgh", "United Kingdom", "Europe", 4, 5, 4, ["may","june","august","september"], ["august"], ["history","culture","architecture","nature","festivals","food"], "A dramatic castle-topped city with medieval charm, whisky heritage, and the world's biggest arts festival."),
    d("bath-uk", "Bath", "United Kingdom", "Europe", 3, 5, 4, ["may","june","september","october"], ["july","august"], ["history","architecture","relaxation","culture","food","nature"], "Roman baths, Georgian architecture, and Jane Austen heritage in one of England's most elegant cities."),
  ],
  "Germany": [
    d("berlin-germany", "Berlin", "Germany", "Europe", 3, 4, 5, ["may","june","september"], ["july","august"], ["history","nightlife","culture","art","food","museums"], "A city of reinvention — Cold War history, cutting-edge art, legendary nightlife, and a diverse food scene."),
    d("munich-germany", "Munich", "Germany", "Europe", 4, 5, 5, ["may","june","september","october"], ["september","october"], ["culture","food","history","nature","beer","architecture"], "Beer gardens, Bavarian charm, Alpine day trips, and world-class art museums."),
    d("heidelberg-germany", "Heidelberg", "Germany", "Europe", 3, 5, 4, ["may","june","september","october"], ["july","august"], ["history","culture","nature","architecture","hiking","romance"], "A storybook university town with a hilltop castle, old bridge, and the scenic Neckar River."),
  ],
  "Netherlands": [
    d("amsterdam-netherlands", "Amsterdam", "Netherlands", "Europe", 4, 4, 5, ["april","may","june","september"], ["july","august"], ["culture","art","nightlife","food","history","cycling"], "Canal-lined streets, Van Gogh and Rembrandt, legendary nightlife, and the world's most bike-friendly city."),
    d("rotterdam-netherlands", "Rotterdam", "Netherlands", "Europe", 3, 5, 5, ["may","june","september","october"], ["july","august"], ["architecture","culture","food","art","nightlife","shopping"], "A modernist marvel rebuilt after WWII — stunning architecture, a vibrant food hall, and innovative design everywhere."),
    d("utrecht-netherlands", "Utrecht", "Netherlands", "Europe", 3, 5, 5, ["april","may","september","october"], ["july","august"], ["culture","food","history","shopping","cycling","architecture"], "A charming university city with sunken canals, medieval churches, and a local vibe without the tourist crowds."),
  ],
  "Switzerland": [
    d("zurich-switzerland", "Zurich", "Switzerland", "Europe", 5, 5, 5, ["june","july","august","september"], ["july","august"], ["nature","culture","food","shopping","hiking","art"], "Switzerland's largest city — lakeside dining, world-class museums, and easy access to Alpine day trips."),
    d("lucerne-switzerland", "Lucerne", "Switzerland", "Europe", 5, 5, 5, ["june","july","august","september"], ["july","august"], ["nature","hiking","culture","history","photography","relaxation"], "A fairy-tale lakeside town framed by snow-capped peaks — the Chapel Bridge, Mount Pilatus, and crystal-clear waters."),
    d("interlaken-switzerland", "Interlaken", "Switzerland", "Europe", 5, 5, 4, ["june","july","august","september"], ["july","august"], ["adventure","nature","hiking","photography","skiing","relaxation"], "The adventure capital of Switzerland — paragliding, canyoning, and jaw-dropping views of Jungfrau, Mönch, and Eiger."),
  ],
  "Austria": [
    d("vienna-austria", "Vienna", "Austria", "Europe", 3, 5, 5, ["april","may","september","october"], ["july","august"], ["culture","music","food","architecture","history","art"], "Imperial palaces, world-class opera, legendary coffee houses, and a thriving food scene in the heart of Europe."),
    d("salzburg-austria", "Salzburg", "Austria", "Europe", 3, 5, 5, ["june","july","september","october"], ["july","august"], ["music","culture","history","nature","architecture","food"], "Mozart's birthplace, Sound of Music filming locations, baroque architecture, and stunning Alpine surroundings."),
    d("innsbruck-austria", "Innsbruck", "Austria", "Europe", 3, 5, 4, ["june","july","january","february"], ["july","february"], ["nature","hiking","skiing","culture","architecture","adventure"], "An Alpine gem where medieval old town meets Olympic ski slopes — mountains literally at your doorstep."),
  ],
  "Czech Republic": [
    d("prague-czech", "Prague", "Czech Republic", "Europe", 2, 4, 5, ["april","may","september","october"], ["july","august"], ["history","architecture","nightlife","food","culture","beer"], "One of Europe's most stunning capitals — Gothic spires, cheap beer, fairy-tale bridges, and a thriving nightlife."),
    d("cesky-krumlov-czech", "Český Krumlov", "Czech Republic", "Europe", 2, 5, 3, ["may","june","september","october"], ["july","august"], ["history","culture","architecture","nature","art","food"], "A UNESCO gem — a medieval town wrapped around a river bend with a stunning castle and bohemian charm."),
    d("brno-czech", "Brno", "Czech Republic", "Europe", 2, 5, 4, ["may","june","september","october"], ["july","august"], ["culture","food","nightlife","history","architecture","art"], "Czech Republic's underrated second city — hip cafés, modernist architecture, and excellent wine country nearby."),
  ],
  "Croatia": [
    d("dubrovnik-croatia", "Dubrovnik", "Croatia", "Europe", 3, 5, 4, ["may","june","september","october"], ["july","august"], ["history","beach","culture","food","architecture","nature"], "The 'Pearl of the Adriatic' — medieval walls, Game of Thrones locations, and crystal-clear Adriatic waters."),
    d("split-croatia", "Split", "Croatia", "Europe", 2, 5, 4, ["may","june","september","october"], ["july","august"], ["history","beach","food","culture","nightlife","nature"], "A vibrant coastal city built around a Roman emperor's palace — stunning beaches and an authentic local vibe."),
    d("plitvice-croatia", "Plitvice Lakes", "Croatia", "Europe", 2, 5, 3, ["may","june","september","october"], ["july","august"], ["nature","hiking","photography","relaxation","adventure","wildlife"], "A cascading wonderland of 16 terraced lakes and countless waterfalls — Croatia's most breathtaking national park."),
  ],
  "Ireland": [
    d("dublin-ireland", "Dublin", "Ireland", "Europe", 4, 5, 5, ["may","june","september"], ["july","august"], ["culture","nightlife","food","history","music","literature"], "Literary pubs, Georgian architecture, and the friendliest people you'll meet — Dublin is a craic-filled cultural capital."),
    d("galway-ireland", "Galway", "Ireland", "Europe", 3, 5, 4, ["may","june","july","september"], ["july","august"], ["culture","music","food","nature","festivals","nightlife"], "Ireland's cultural heart — traditional music in every pub, the Wild Atlantic Way, and bohemian street life."),
    d("ring-of-kerry-ireland", "Ring of Kerry", "Ireland", "Europe", 3, 5, 3, ["may","june","september"], ["july","august"], ["nature","hiking","photography","culture","relaxation","driving"], "One of the world's great scenic drives — rugged coastline, rolling green hills, and ancient stone forts."),
  ],
  "Sweden": [
    d("stockholm-sweden", "Stockholm", "Sweden", "Europe", 4, 5, 5, ["june","july","august","september"], ["july","august"], ["culture","food","design","history","nature","architecture"], "A stunning archipelago capital spread across 14 islands — Nordic design, innovative cuisine, and fascinating Viking history."),
    d("gothenburg-sweden", "Gothenburg", "Sweden", "Europe", 4, 5, 5, ["june","july","august","september"], ["july","august"], ["food","culture","nature","art","nightlife","shopping"], "Sweden's friendliest city — home to its best seafood, charming canals, and a thriving craft beer scene."),
    d("kiruna-sweden", "Kiruna", "Sweden", "Europe", 4, 5, 3, ["december","january","february","march"], ["february","march"], ["nature","adventure","photography","culture","skiing","wildlife"], "Chase the Northern Lights, stay in the Ice Hotel, and experience the magical Arctic wilderness of Swedish Lapland."),
  ],
  "Norway": [
    d("oslo-norway", "Oslo", "Norway", "Europe", 5, 5, 5, ["june","july","august","september"], ["july","august"], ["culture","food","nature","museums","art","architecture"], "A compact, walkable capital surrounded by fjords and forests — world-class museums and the New Nordic food movement."),
    d("bergen-norway", "Bergen", "Norway", "Europe", 5, 5, 4, ["june","july","august"], ["july","august"], ["nature","culture","food","hiking","history","photography"], "Gateway to the fjords — colorful Bryggen wharf, stunning mountain hikes, and seafood straight from the harbor."),
    d("tromso-norway", "Tromsø", "Norway", "Europe", 5, 5, 3, ["january","february","september","october"], ["february"], ["nature","adventure","photography","culture","wildlife","hiking"], "The gateway to the Arctic — Northern Lights, midnight sun, whale watching, and the world's northernmost everything."),
  ],
  "Denmark": [
    d("copenhagen-denmark", "Copenhagen", "Denmark", "Europe", 4, 5, 5, ["may","june","july","august"], ["july","august"], ["food","design","culture","cycling","architecture","nightlife"], "The world's happiest city — Michelin-starred New Nordic cuisine, colorful Nyhavn, and Tivoli Gardens magic."),
    d("aarhus-denmark", "Aarhus", "Denmark", "Europe", 4, 5, 5, ["june","july","august","september"], ["july","august"], ["culture","food","art","history","nightlife","nature"], "Denmark's second city — a vibrant university town with world-class museums, food scene, and Viking history."),
    d("bornholm-denmark", "Bornholm", "Denmark", "Europe", 3, 5, 3, ["june","july","august"], ["july","august"], ["nature","food","beach","cycling","art","relaxation"], "Denmark's sunshine island — artisan smokeries, white sandy beaches, medieval round churches, and cycling paradise."),
  ],
  "Poland": [
    d("krakow-poland", "Kraków", "Poland", "Europe", 2, 4, 4, ["may","june","september","october"], ["july","august"], ["history","culture","food","nightlife","architecture","art"], "A medieval marvel — stunning Main Square, Wawel Castle, vibrant nightlife, and powerful Holocaust memorial sites nearby."),
    d("warsaw-poland", "Warsaw", "Poland", "Europe", 2, 4, 5, ["may","june","september","october"], ["july","august"], ["history","culture","food","nightlife","art","architecture"], "A city reborn — from WWII devastation to a thriving cultural capital with a booming food and cocktail scene."),
    d("gdansk-poland", "Gdańsk", "Poland", "Europe", 2, 5, 4, ["june","july","august","september"], ["july","august"], ["history","culture","beach","food","architecture","amber"], "A stunning Baltic port city — colorful merchant houses, amber markets, and beautiful beaches along the coast."),
  ],
  "Hungary": [
    d("budapest-hungary", "Budapest", "Hungary", "Europe", 2, 4, 4, ["april","may","september","october"], ["july","august"], ["culture","food","nightlife","history","architecture","relaxation"], "The 'Paris of the East' — thermal baths, ruin bars, stunning Danube views, and incredible value for a European capital."),
    d("eger-hungary", "Eger", "Hungary", "Europe", 1, 4, 3, ["may","june","september","october"], ["july","august"], ["wine","history","culture","relaxation","food","architecture"], "A baroque beauty famous for Bull's Blood wine, Ottoman-era thermal baths, and a stunning hilltop castle."),
    d("lake-balaton-hungary", "Lake Balaton", "Hungary", "Europe", 1, 5, 3, ["june","july","august"], ["july","august"], ["beach","nature","wine","relaxation","food","cycling"], "Central Europe's largest lake — Hungarian summer paradise with beaches, vineyards, and charming lakeside villages."),
  ],
  "Iceland": [
    d("reykjavik-iceland", "Reykjavik", "Iceland", "Europe", 5, 5, 4, ["june","july","august","september"], ["july","august"], ["nature","adventure","culture","food","photography","nightlife"], "The world's northernmost capital — geothermal pools, creative food scene, and a base for incredible natural wonders."),
    d("golden-circle-iceland", "Golden Circle", "Iceland", "Europe", 5, 5, 3, ["june","july","august","september"], ["july","august"], ["nature","adventure","photography","hiking","geology","wildlife"], "Iceland's most famous route — Þingvellir tectonic plates, Geysir eruptions, and the thundering Gullfoss waterfall."),
    d("vik-iceland", "Vík & South Coast", "Iceland", "Europe", 5, 5, 2, ["june","july","august"], ["july","august"], ["nature","photography","adventure","hiking","beach","wildlife"], "Black sand beaches, glacier hikes, ice caves, and dramatic waterfalls along Iceland's stunning southern coast."),
  ],
  "Finland": [
    d("helsinki-finland", "Helsinki", "Finland", "Europe", 4, 5, 5, ["june","july","august","september"], ["july","august"], ["design","food","culture","sauna","architecture","nature"], "A compact design capital — art nouveau architecture, legendary saunas, innovative Nordic cuisine, and island hopping."),
    d("rovaniemi-finland", "Rovaniemi", "Finland", "Europe", 4, 5, 3, ["december","january","february","march"], ["december","february"], ["nature","adventure","photography","culture","wildlife","skiing"], "The official hometown of Santa Claus — Northern Lights, husky safaris, and magical Arctic experiences."),
    d("turku-finland", "Turku", "Finland", "Europe", 4, 5, 4, ["june","july","august"], ["july","august"], ["culture","food","history","nature","architecture","festivals"], "Finland's oldest city — medieval castle, riverside dining, island archipelago, and a vibrant arts scene."),
  ],
  "Romania": [
    d("bucharest-romania", "Bucharest", "Romania", "Europe", 1, 3, 4, ["may","june","september","october"], ["july","august"], ["history","nightlife","food","culture","architecture","art"], "A vibrant capital mixing Belle Époque elegance with communist-era grandeur and an explosive nightlife scene."),
    d("brasov-romania", "Brașov", "Romania", "Europe", 1, 4, 3, ["may","june","september","october"], ["july","august"], ["history","nature","hiking","culture","architecture","adventure"], "A Transylvanian gem — medieval old town, Dracula's castle nearby, and stunning Carpathian mountain hikes."),
    d("sibiu-romania", "Sibiu", "Romania", "Europe", 1, 4, 3, ["may","june","september","october"], ["july","august"], ["culture","history","food","architecture","art","nature"], "One of Europe's best-kept secrets — colorful medieval squares, traditional Transylvanian cuisine, and friendly locals."),
  ],
  "Bulgaria": [
    d("sofia-bulgaria", "Sofia", "Bulgaria", "Europe", 1, 3, 4, ["may","june","september","october"], ["july","august"], ["history","culture","food","nightlife","nature","architecture"], "An underrated capital with 2,000 years of history, hot mineral springs, and outstanding value for money."),
    d("plovdiv-bulgaria", "Plovdiv", "Bulgaria", "Europe", 1, 4, 3, ["may","june","september","october"], ["july","august"], ["history","culture","art","food","architecture","nightlife"], "Europe's oldest continuously inhabited city — ancient Roman amphitheater, colorful old town, and a creative arts scene."),
    d("bansko-bulgaria", "Bansko", "Bulgaria", "Europe", 1, 4, 3, ["january","february","june","july"], ["february","july"], ["skiing","nature","hiking","food","relaxation","adventure"], "Bulgaria's top ski resort town — affordable slopes in winter, stunning mountain hiking in summer, and hearty traditional taverns."),
  ],
  "Montenegro": [
    d("kotor-montenegro", "Kotor", "Montenegro", "Europe", 2, 4, 3, ["may","june","september","october"], ["july","august"], ["history","nature","beach","hiking","culture","photography"], "A stunning fjord-like bay with a medieval old town, dramatic mountain backdrop, and Game of Thrones vibes."),
    d("budva-montenegro", "Budva", "Montenegro", "Europe", 2, 4, 3, ["june","july","august","september"], ["july","august"], ["beach","nightlife","history","food","culture","relaxation"], "The Montenegrin Riviera — old town citadel, beautiful beaches, and the best nightlife on the Adriatic coast."),
    d("durmitor-montenegro", "Durmitor National Park", "Montenegro", "Europe", 1, 4, 2, ["june","july","august","september"], ["july","august"], ["nature","adventure","hiking","photography","rafting","wildlife"], "Dramatic canyons, glacial lakes, and some of Europe's wildest mountain scenery — an adventurer's paradise."),
  ],

  // ─── Asia ────────────────────────────────────────────
  "South Korea": [
    d("seoul-south-korea", "Seoul", "South Korea", "Asia", 3, 5, 5, ["april","may","september","october"], ["july","august"], ["food","culture","shopping","nightlife","technology","history"], "A dazzling capital where ancient palaces sit beside neon-lit streets — K-BBQ, K-pop, and kimchi at every turn."),
    d("busan-south-korea", "Busan", "South Korea", "Asia", 2, 5, 5, ["april","may","september","october"], ["july","august"], ["beach","food","temples","nature","culture","markets"], "South Korea's beach city — seafood markets, colorful villages, stunning temples, and a more laid-back vibe than Seoul."),
    d("jeju-south-korea", "Jeju Island", "South Korea", "Asia", 3, 5, 4, ["april","may","september","october"], ["july","august"], ["nature","beach","hiking","food","culture","relaxation"], "A volcanic island paradise — lava tubes, tangerine orchards, haenyeo diving women, and dramatic coastal hikes."),
  ],
  "Vietnam": [
    d("hanoi-vietnam", "Hanoi", "Vietnam", "Asia", 1, 3, 3, ["october","november","march","april"], ["july","august"], ["food","culture","history","nightlife","shopping","art"], "Vietnam's captivating capital — chaotic Old Quarter streets, the world's best pho, and French colonial charm."),
    d("ho-chi-minh-vietnam", "Ho Chi Minh City", "Vietnam", "Asia", 1, 3, 4, ["december","january","february","march"], ["july","august"], ["food","history","culture","nightlife","shopping","markets"], "A buzzing metropolis of motorbikes, rooftop bars, war history, and some of Southeast Asia's best street food."),
    d("hoi-an-vietnam", "Hoi An", "Vietnam", "Asia", 1, 4, 3, ["february","march","april","may"], ["october","november"], ["culture","food","beach","shopping","history","art"], "A lantern-lit ancient town — tailor shops, cooking classes, beautiful beaches, and one of Asia's most charming old towns."),
  ],
  "India": [
    d("delhi-india", "Delhi", "India", "Asia", 1, 3, 3, ["october","november","february","march"], ["december","january"], ["history","food","culture","temples","shopping","architecture"], "India's capital layers Mughal splendor, British colonial architecture, and vibrant street food markets across Old and New Delhi."),
    d("jaipur-india", "Jaipur", "India", "Asia", 1, 3, 3, ["october","november","february","march"], ["december","january"], ["history","architecture","culture","shopping","art","food"], "The Pink City dazzles with grand palaces, vibrant bazaars, and Rajasthani hospitality — a photographer's paradise."),
    d("goa-india", "Goa", "India", "Asia", 1, 4, 3, ["november","december","january","february"], ["december","january"], ["beach","food","nightlife","relaxation","culture","adventure"], "Portuguese-influenced architecture, palm-fringed beaches, seafood shacks, and a famously relaxed vibe on India's tropical coast."),
  ],
  "Singapore": [
    d("marina-bay-singapore", "Marina Bay", "Singapore", "Asia", 4, 5, 5, ["february","march","october","november"], ["december","january"], ["food","culture","shopping","architecture","nightlife","art"], "A futuristic skyline, Gardens by the Bay, and a hawker food culture so good it's UNESCO-listed."),
    d("chinatown-singapore", "Chinatown & Cultural Districts", "Singapore", "Asia", 4, 5, 5, ["february","march","october","november"], ["december","january"], ["food","culture","history","shopping","art","temples"], "Singapore's historic heart — ornate temples, traditional shophouses, and legendary hawker centers in every neighborhood."),
    d("sentosa-singapore", "Sentosa Island", "Singapore", "Asia", 5, 5, 5, ["february","march","october","november"], ["december","january"], ["beach","adventure","relaxation","food","nightlife","family"], "Singapore's resort island — Universal Studios, pristine beaches, aquarium, and luxury resorts just minutes from downtown."),
  ],
  "Malaysia": [
    d("kuala-lumpur-malaysia", "Kuala Lumpur", "Malaysia", "Asia", 2, 4, 4, ["march","april","september","october"], ["december","january"], ["food","culture","shopping","architecture","nightlife","temples"], "The Petronas Towers, incredible street food from three cultures, and shopping malls to rival anywhere on Earth."),
    d("penang-malaysia", "Penang", "Malaysia", "Asia", 1, 4, 4, ["december","january","february","march"], ["july","august"], ["food","culture","art","history","beach","architecture"], "Asia's food capital — Chinese, Malay, and Indian flavors collide in George Town's UNESCO-listed streets."),
    d("langkawi-malaysia", "Langkawi", "Malaysia", "Asia", 2, 4, 3, ["december","january","february","march"], ["july","august"], ["beach","nature","relaxation","adventure","food","island"], "A duty-free archipelago paradise — pristine beaches, mangrove kayaking, sky bridge, and incredible sunsets."),
  ],
  "Philippines": [
    d("manila-philippines", "Manila", "Philippines", "Asia", 1, 3, 3, ["december","january","february","march"], ["july","august"], ["food","culture","history","nightlife","shopping","art"], "A chaotic, vibrant capital — Spanish colonial history, incredible Filipino cuisine, and legendary hospitality."),
    d("palawan-philippines", "Palawan", "Philippines", "Asia", 1, 4, 2, ["december","january","february","march"], ["july","august"], ["beach","nature","diving","adventure","island","photography"], "The world's most beautiful island — underground rivers, turquoise lagoons, and El Nido's jaw-dropping limestone cliffs."),
    d("cebu-philippines", "Cebu", "Philippines", "Asia", 1, 4, 3, ["december","january","february","march"], ["july","august"], ["beach","adventure","diving","food","history","nature"], "Whale shark encounters, stunning waterfalls, island hopping, and the birthplace of Christianity in Asia."),
  ],
  "Sri Lanka": [
    d("colombo-sri-lanka", "Colombo", "Sri Lanka", "Asia", 1, 3, 3, ["december","january","february","march"], ["may","june"], ["food","culture","history","shopping","architecture","temples"], "A vibrant capital blending colonial architecture, Buddhist temples, and an emerging food and cocktail scene."),
    d("kandy-sri-lanka", "Kandy", "Sri Lanka", "Asia", 1, 4, 3, ["december","january","february","march"], ["may","june"], ["culture","temples","nature","history","food","hiking"], "Sri Lanka's cultural capital — the sacred Temple of the Tooth, lush botanical gardens, and misty hill country."),
    d("ella-sri-lanka", "Ella", "Sri Lanka", "Asia", 1, 4, 2, ["january","february","march","september"], ["may","june"], ["nature","hiking","adventure","photography","relaxation","food"], "A backpacker favorite in the hill country — Nine Arches Bridge, tea plantations, and stunning mountain hikes."),
  ],
  "Nepal": [
    d("kathmandu-nepal", "Kathmandu", "Nepal", "Asia", 1, 3, 2, ["october","november","march","april"], ["october","november"], ["culture","temples","history","adventure","hiking","food"], "Ancient temples, bustling bazaars, and a gateway to the Himalayas — Kathmandu is a spiritual and cultural treasure."),
    d("pokhara-nepal", "Pokhara", "Nepal", "Asia", 1, 4, 2, ["october","november","march","april"], ["october","november"], ["nature","adventure","hiking","relaxation","lake","mountains"], "Lakeside tranquility with Annapurna mountain views, paragliding, trekking trails, and a laid-back traveler vibe."),
    d("chitwan-nepal", "Chitwan", "Nepal", "Asia", 1, 4, 2, ["october","november","february","march"], ["october","november"], ["nature","wildlife","adventure","culture","safari","birdwatching"], "Nepal's top wildlife destination — spot rhinos, tigers, and exotic birds in lush subtropical jungle."),
  ],
  "Cambodia": [
    d("siem-reap-cambodia", "Siem Reap", "Cambodia", "Asia", 1, 3, 3, ["november","december","january","february"], ["december","january"], ["temples","history","culture","food","art","nature"], "Gateway to Angkor Wat — the world's largest religious monument, plus a buzzing pub street and floating villages."),
    d("phnom-penh-cambodia", "Phnom Penh", "Cambodia", "Asia", 1, 3, 3, ["november","december","january","february"], ["december","january"], ["history","culture","food","nightlife","architecture","markets"], "Cambodia's capital — royal palaces, powerful genocide history, riverside dining, and a booming rooftop bar scene."),
    d("koh-rong-cambodia", "Koh Rong", "Cambodia", "Asia", 1, 3, 2, ["november","december","january","february","march"], ["december","january"], ["beach","nature","relaxation","diving","adventure","island"], "Cambodia's paradise island — bioluminescent plankton, white sand beaches, and a true castaway vibe."),
  ],
  "Myanmar": [
    d("bagan-myanmar", "Bagan", "Myanmar", "Asia", 1, 3, 2, ["october","november","february","march"], ["december","january"], ["temples","history","culture","photography","adventure","nature"], "Over 2,000 ancient temples scattered across a vast plain — hot air balloon rides at sunrise are unforgettable."),
    d("yangon-myanmar", "Yangon", "Myanmar", "Asia", 1, 3, 3, ["october","november","february","march"], ["december","january"], ["culture","temples","food","history","architecture","markets"], "The golden Shwedagon Pagoda, colonial architecture, vibrant street food, and a city on the cusp of transformation."),
    d("inle-lake-myanmar", "Inle Lake", "Myanmar", "Asia", 1, 4, 2, ["october","november","february","march"], ["december","january"], ["nature","culture","photography","food","relaxation","markets"], "Floating gardens, leg-rowing fishermen, and serene monastery visits on one of Asia's most magical lakes."),
  ],
  "China": [
    d("beijing-china", "Beijing", "China", "Asia", 2, 4, 5, ["april","may","september","october"], ["july","august"], ["history","culture","food","architecture","temples","museums"], "The Great Wall, Forbidden City, and Peking duck — thousands of years of imperial history in a modern megacity."),
    d("shanghai-china", "Shanghai", "China", "Asia", 3, 4, 5, ["april","may","october","november"], ["july","august"], ["food","culture","shopping","architecture","nightlife","art"], "The futuristic Bund skyline, French Concession charm, incredible dumplings, and China's most cosmopolitan city."),
    d("chengdu-china", "Chengdu", "China", "Asia", 2, 4, 4, ["march","april","october","november"], ["july","august"], ["food","culture","nature","wildlife","history","relaxation"], "Giant pandas, the world's spiciest cuisine, ancient teahouses, and the most relaxed pace of any Chinese megacity."),
  ],
  "Taiwan": [
    d("taipei-taiwan", "Taipei", "Taiwan", "Asia", 2, 5, 5, ["march","april","october","november"], ["july","august"], ["food","culture","temples","nightlife","shopping","nature"], "Night markets, hot springs, stunning temples, and some of the best street food on Earth — Taipei punches way above its weight."),
    d("jiufen-taiwan", "Jiufen & Northeast Coast", "Taiwan", "Asia", 2, 5, 4, ["march","april","october","november"], ["july","august"], ["culture","nature","food","photography","history","hiking"], "Spirited Away lantern streets, coastal hikes, abandoned gold mines, and atmospheric teahouses perched on misty hillsides."),
    d("sun-moon-lake-taiwan", "Sun Moon Lake", "Taiwan", "Asia", 2, 5, 3, ["march","april","october","november"], ["july","august"], ["nature","cycling","culture","relaxation","hiking","photography"], "Taiwan's most beautiful lake — cycling trails, indigenous Thao culture, temple visits, and misty mountain scenery."),
  ],

  // ─── Americas ────────────────────────────────────────
  "Canada": [
    d("vancouver-canada", "Vancouver", "Canada", "North America", 4, 5, 5, ["june","july","august","september"], ["july","august"], ["nature","food","culture","hiking","beach","cycling"], "Mountains meet ocean — ski in the morning, beach in the afternoon, and dine on world-class Asian fusion at night."),
    d("montreal-canada", "Montreal", "Canada", "North America", 3, 5, 5, ["june","july","august","september"], ["july","august"], ["food","culture","nightlife","festivals","art","history"], "North America's most European city — legendary poutine, thriving arts scene, and summer festivals every weekend."),
    d("banff-canada", "Banff", "Canada", "North America", 4, 5, 4, ["june","july","august","january"], ["july","january"], ["nature","hiking","skiing","photography","wildlife","adventure"], "Turquoise lakes, towering Rockies, and pristine wilderness — Canada's most spectacular national park."),
  ],
  "Costa Rica": [
    d("san-jose-costa-rica", "San José & Central Valley", "Costa Rica", "Central America", 2, 4, 3, ["december","january","february","march"], ["march","december"], ["nature","culture","food","adventure","coffee","history"], "Costa Rica's cultural heart — coffee plantations, volcanic hot springs, and a gateway to both coasts."),
    d("arenal-costa-rica", "Arenal", "Costa Rica", "Central America", 2, 4, 3, ["december","january","february","march"], ["december","january"], ["adventure","nature","hiking","relaxation","wildlife","photography"], "A perfect volcano cone, hot springs, zip-lining, and hanging bridges — Costa Rica's adventure capital."),
    d("manuel-antonio-costa-rica", "Manuel Antonio", "Costa Rica", "Central America", 3, 4, 3, ["december","january","february","march"], ["december","march"], ["beach","nature","wildlife","hiking","relaxation","adventure"], "Where rainforest meets beach — monkeys, sloths, toucans, and some of Central America's most beautiful coves."),
  ],
  "Cuba": [
    d("havana-cuba", "Havana", "Cuba", "Caribbean", 2, 4, 3, ["november","december","january","february","march"], ["december","march"], ["culture","history","music","food","architecture","nightlife"], "Vintage cars, crumbling colonial beauty, salsa music pouring from every doorway, and mojitos on the Malecón."),
    d("vinales-cuba", "Viñales", "Cuba", "Caribbean", 1, 4, 2, ["november","december","january","february"], ["december","january"], ["nature","culture","food","hiking","relaxation","photography"], "Dramatic limestone mogotes, tobacco farms, horseback riding, and the most laid-back Cuban countryside."),
    d("trinidad-cuba", "Trinidad", "Cuba", "Caribbean", 1, 5, 2, ["november","december","january","february","march"], ["december","march"], ["history","culture","music","food","beach","architecture"], "A perfectly preserved colonial town — cobblestone streets, live music, nearby beaches, and a frozen-in-time feel."),
  ],
  "Brazil": [
    d("rio-brazil", "Rio de Janeiro", "Brazil", "South America", 2, 3, 4, ["may","june","september","october"], ["february","december"], ["beach","culture","nature","nightlife","music","food"], "Christ the Redeemer, Copacabana, Carnival, and samba — Rio is pure energy wrapped in stunning natural beauty."),
    d("sao-paulo-brazil", "São Paulo", "Brazil", "South America", 3, 3, 5, ["april","may","september","october"], ["december","january"], ["food","culture","art","nightlife","shopping","music"], "South America's megacity — the best restaurant scene in the hemisphere, world-class museums, and legendary nightlife."),
    d("salvador-brazil", "Salvador", "Brazil", "South America", 1, 3, 3, ["september","october","november","december"], ["february","january"], ["culture","music","food","history","beach","dance"], "The soul of Brazil — Afro-Brazilian culture, capoeira, vibrant Pelourinho old town, and incredible Bahian cuisine."),
  ],
  "Argentina": [
    d("buenos-aires-argentina", "Buenos Aires", "Argentina", "South America", 2, 3, 4, ["march","april","october","november"], ["january","february"], ["food","culture","nightlife","tango","architecture","art"], "The 'Paris of South America' — world-class steak, passionate tango, colorful La Boca, and café culture to rival Europe."),
    d("patagonia-argentina", "Patagonia", "Argentina", "South America", 3, 4, 2, ["november","december","january","february"], ["january","february"], ["nature","hiking","adventure","photography","wildlife","glaciers"], "The end of the world — Perito Moreno glacier, Torres del Paine views, guanaco herds, and vast untouched wilderness."),
    d("mendoza-argentina", "Mendoza", "Argentina", "South America", 2, 4, 3, ["march","april","october","november"], ["march","april"], ["wine","food","nature","adventure","cycling","relaxation"], "Argentina's wine country — Malbec tastings with Andes views, gourmet dining, and white-water rafting adventures."),
  ],
  "Colombia": [
    d("bogota-colombia", "Bogotá", "Colombia", "South America", 1, 3, 4, ["december","january","february","march"], ["december","march"], ["culture","food","art","history","nightlife","museums"], "A high-altitude cultural powerhouse — world-class museums, incredible street art, and a booming food scene."),
    d("cartagena-colombia", "Cartagena", "Colombia", "South America", 2, 3, 4, ["december","january","february","march"], ["december","january"], ["history","beach","culture","food","nightlife","architecture"], "A stunning walled colonial city on the Caribbean — colorful streets, rooftop bars, and nearby island paradises."),
    d("medellin-colombia", "Medellín", "Colombia", "South America", 1, 3, 4, ["december","january","february","march"], ["december","march"], ["culture","food","nightlife","nature","art","adventure"], "The City of Eternal Spring — incredible transformation, innovative public spaces, and the friendliest people in Colombia."),
  ],
  "Peru": [
    d("lima-peru", "Lima", "Peru", "South America", 2, 3, 4, ["december","january","february","march"], ["january","february"], ["food","culture","history","art","nightlife","museums"], "South America's gastronomic capital — ceviche, pisco sours, pre-Columbian museums, and Pacific coast sunsets."),
    d("cusco-peru", "Cusco", "Peru", "South America", 1, 4, 3, ["may","june","july","august"], ["july","august"], ["history","culture","hiking","food","architecture","adventure"], "The ancient Inca capital and gateway to Machu Picchu — cobblestone streets, Inca walls, and high-altitude magic."),
    d("sacred-valley-peru", "Sacred Valley", "Peru", "South America", 1, 4, 2, ["may","june","july","august"], ["july","august"], ["nature","history","culture","hiking","adventure","photography"], "Inca ruins, traditional villages, and the famous train to Machu Picchu through a breathtaking Andean landscape."),
  ],
  "Chile": [
    d("santiago-chile", "Santiago", "Chile", "South America", 3, 4, 5, ["october","november","march","april"], ["january","february"], ["food","wine","culture","nature","art","architecture"], "A modern capital framed by the Andes — excellent wine, vibrant neighborhoods, and world-class restaurants."),
    d("valparaiso-chile", "Valparaíso", "Chile", "South America", 2, 3, 3, ["october","november","march","april"], ["january","february"], ["art","culture","food","architecture","photography","nightlife"], "A UNESCO port city of rainbow houses, street art, funiculars, and Pablo Neruda's former home."),
    d("atacama-chile", "Atacama Desert", "Chile", "South America", 3, 4, 2, ["march","april","september","october"], ["january","february"], ["nature","adventure","photography","astronomy","hiking","geology"], "The driest desert on Earth — surreal salt flats, geysers, stargazing, and Mars-like landscapes."),
  ],
  "Ecuador": [
    d("quito-ecuador", "Quito", "Ecuador", "South America", 1, 3, 3, ["june","july","august","september"], ["december","january"], ["culture","history","food","architecture","nature","art"], "A UNESCO colonial gem nestled in the Andes — stunning churches, vibrant markets, and the equator monument."),
    d("galapagos-ecuador", "Galápagos Islands", "Ecuador", "South America", 4, 5, 2, ["june","july","december","january"], ["july","december"], ["nature","wildlife","adventure","diving","photography","beach"], "Darwin's living laboratory — swim with sea lions, walk among giant tortoises, and snorkel with marine iguanas."),
    d("banos-ecuador", "Baños", "Ecuador", "South America", 1, 4, 3, ["june","july","august","september"], ["december","january"], ["adventure","nature","hiking","relaxation","food","cycling"], "Ecuador's adventure capital — hot springs, waterfall hikes, swing at the end of the world, and white-water rafting."),
  ],

  // ─── Africa ──────────────────────────────────────────
  "Morocco": [
    d("marrakech-morocco", "Marrakech", "Morocco", "Africa", 2, 3, 3, ["march","april","october","november"], ["july","august"], ["culture","food","shopping","history","architecture","art"], "A sensory overload — bustling souks, stunning palaces, rooftop dining, and the magical Djemaa el-Fna square."),
    d("fes-morocco", "Fes", "Morocco", "Africa", 1, 3, 3, ["march","april","october","november"], ["july","august"], ["culture","history","food","architecture","art","shopping"], "The world's largest car-free urban area — medieval medina, ancient tanneries, and Morocco's spiritual heart."),
    d("chefchaouen-morocco", "Chefchaouen", "Morocco", "Africa", 1, 4, 2, ["april","may","september","october"], ["july","august"], ["photography","culture","hiking","relaxation","art","nature"], "The Blue Pearl of Morocco — every wall and doorway painted in shades of blue, nestled in the Rif Mountains."),
  ],
  "South Africa": [
    d("cape-town-south-africa", "Cape Town", "South Africa", "Africa", 2, 3, 4, ["october","november","february","march"], ["december","january"], ["nature","food","wine","beach","adventure","culture"], "Table Mountain, stunning vineyards, world-class beaches, and a food scene that rivals any global city."),
    d("kruger-south-africa", "Kruger National Park", "South Africa", "Africa", 2, 3, 3, ["may","june","july","august","september"], ["july","august"], ["wildlife","nature","photography","adventure","safari","birdwatching"], "Africa's greatest game reserve — spot the Big Five on self-drive or guided safaris in stunning bushveld."),
    d("garden-route-south-africa", "Garden Route", "South Africa", "Africa", 2, 4, 3, ["october","november","february","march"], ["december","january"], ["nature","adventure","beach","hiking","wildlife","food"], "A spectacular coastal road — forests, beaches, whale watching, bungee jumping, and charming towns."),
  ],
  "Egypt": [
    d("cairo-egypt", "Cairo", "Egypt", "Africa", 1, 3, 3, ["october","november","march","april"], ["july","august"], ["history","culture","architecture","food","museums","shopping"], "The Pyramids of Giza, the Egyptian Museum, and chaotic Khan El Khalili bazaar — 5,000 years of history at your feet."),
    d("luxor-egypt", "Luxor", "Egypt", "Africa", 1, 3, 3, ["october","november","march","april"], ["july","august"], ["history","culture","temples","architecture","photography","nature"], "The world's greatest open-air museum — Valley of the Kings, Karnak Temple, and Nile felucca rides."),
    d("aswan-egypt", "Aswan", "Egypt", "Africa", 1, 4, 3, ["october","november","march","april"], ["july","august"], ["history","culture","nature","relaxation","temples","photography"], "The most relaxed city in Egypt — Nubian villages, Philae Temple, and felucca sailing on the scenic Nile."),
  ],
  "Kenya": [
    d("nairobi-kenya", "Nairobi", "Kenya", "Africa", 2, 3, 3, ["january","february","july","august"], ["july","august"], ["wildlife","culture","food","nature","adventure","history"], "A modern African capital — visit baby elephants, giraffe centers, and vibrant markets before heading on safari."),
    d("masai-mara-kenya", "Masai Mara", "Kenya", "Africa", 3, 3, 2, ["july","august","september","october"], ["august","september"], ["wildlife","safari","nature","photography","culture","adventure"], "The world's greatest wildlife spectacle — the Great Migration, Big Five sightings, and Maasai cultural experiences."),
    d("diani-beach-kenya", "Diani Beach", "Kenya", "Africa", 2, 3, 3, ["january","february","september","october"], ["december","january"], ["beach","nature","relaxation","diving","adventure","food"], "Kenya's best beach — white sand, turquoise Indian Ocean waters, coral reefs, and nearby wildlife reserves."),
  ],
  "Tanzania": [
    d("arusha-tanzania", "Arusha & Serengeti", "Tanzania", "Africa", 2, 3, 2, ["june","july","august","september"], ["july","august"], ["wildlife","safari","nature","photography","adventure","culture"], "Gateway to the Serengeti — the world's most famous national park with millions of wildebeest and big cats."),
    d("zanzibar-tanzania", "Zanzibar", "Tanzania", "Africa", 2, 3, 2, ["june","july","august","september","february"], ["august","february"], ["beach","culture","food","history","relaxation","diving"], "The Spice Island — Stone Town's winding alleys, pristine beaches, spice tours, and incredible seafood."),
    d("kilimanjaro-tanzania", "Mount Kilimanjaro", "Tanzania", "Africa", 3, 3, 2, ["january","february","august","september"], ["february","september"], ["hiking","adventure","nature","photography","challenge","wildlife"], "Africa's highest peak — a life-changing trek through five climate zones to the Roof of Africa."),
  ],
  "Ethiopia": [
    d("addis-ababa-ethiopia", "Addis Ababa", "Ethiopia", "Africa", 1, 3, 3, ["october","november","december","january"], ["december","january"], ["culture","food","history","music","coffee","art"], "The birthplace of coffee, the African Union's capital, and a thriving jazz and food scene — try the injera!"),
    d("lalibela-ethiopia", "Lalibela", "Ethiopia", "Africa", 1, 3, 1, ["october","november","december","january"], ["december","january"], ["history","culture","architecture","temples","photography","hiking"], "Extraordinary rock-hewn churches carved from solid rock — Africa's 'New Jerusalem' and a UNESCO masterpiece."),
    d("simien-mountains-ethiopia", "Simien Mountains", "Ethiopia", "Africa", 1, 3, 1, ["october","november","december","january"], ["october","november"], ["nature","hiking","adventure","wildlife","photography","culture"], "Ethiopia's roof — dramatic escarpments, endemic gelada baboons, and some of Africa's most spectacular trekking."),
  ],

  // ─── Middle East ─────────────────────────────────────
  "United Arab Emirates": [
    d("dubai-uae", "Dubai", "United Arab Emirates", "Middle East", 4, 5, 5, ["november","december","january","february","march"], ["december","january"], ["shopping","architecture","food","luxury","beach","nightlife"], "A futuristic playground — the world's tallest building, indoor ski slopes, desert safaris, and luxury at every turn."),
    d("abu-dhabi-uae", "Abu Dhabi", "United Arab Emirates", "Middle East", 4, 5, 5, ["november","december","january","february","march"], ["december","january"], ["culture","architecture","luxury","beach","food","art"], "The stunning Sheikh Zayed Mosque, Louvre Abu Dhabi, and a more refined, cultural take on Gulf luxury."),
    d("ras-al-khaimah-uae", "Ras Al Khaimah", "United Arab Emirates", "Middle East", 3, 5, 4, ["november","december","january","february","march"], ["december","january"], ["adventure","nature","beach","relaxation","hiking","history"], "The UAE's adventure emirate — Jebel Jais zip line, desert glamping, and beautiful beaches without Dubai crowds."),
  ],
  "Jordan": [
    d("amman-jordan", "Amman", "Jordan", "Middle East", 2, 4, 4, ["march","april","october","november"], ["july","august"], ["history","culture","food","architecture","shopping","art"], "A modern Middle Eastern capital built on ancient Roman ruins — hummus, hospitality, and a hilltop citadel."),
    d("petra-jordan", "Petra", "Jordan", "Middle East", 2, 4, 3, ["march","april","october","november"], ["july","august"], ["history","architecture","hiking","photography","culture","adventure"], "The Rose City — a jaw-dropping ancient Nabataean city carved into pink sandstone cliffs. A true wonder of the world."),
    d("wadi-rum-jordan", "Wadi Rum", "Jordan", "Middle East", 1, 4, 2, ["march","april","october","november"], ["july","august"], ["nature","adventure","photography","camping","hiking","culture"], "Mars on Earth — towering red sandstone formations, Bedouin camps, and the most spectacular desert stargazing."),
  ],
  "Israel": [
    d("tel-aviv-israel", "Tel Aviv", "Israel", "Middle East", 4, 4, 5, ["april","may","october","november"], ["july","august"], ["food","beach","nightlife","culture","art","architecture"], "The 'White City' on the Mediterranean — world-class food, stunning Bauhaus architecture, and legendary nightlife."),
    d("jerusalem-israel", "Jerusalem", "Israel", "Middle East", 3, 4, 5, ["april","may","october","november"], ["july","august"], ["history","culture","religion","food","architecture","art"], "Three thousand years of history — the Western Wall, Church of the Holy Sepulchre, and Dome of the Rock in one sacred city."),
    d("dead-sea-israel", "Dead Sea", "Israel", "Middle East", 3, 4, 3, ["march","april","october","november"], ["july","august"], ["nature","relaxation","photography","adventure","history","wellness"], "Float in the world's saltiest body of water — therapeutic mud baths, desert oasis, and Masada fortress at sunrise."),
  ],
  "Oman": [
    d("muscat-oman", "Muscat", "Oman", "Middle East", 3, 5, 4, ["october","november","february","march"], ["july","august"], ["culture","architecture","food","nature","history","beach"], "A dignified Arabian capital — the stunning Sultan Qaboos Mosque, vibrant souks, and dramatic coastal scenery."),
    d("wahiba-sands-oman", "Wahiba Sands", "Oman", "Middle East", 2, 5, 2, ["october","november","february","march"], ["july","august"], ["nature","adventure","camping","photography","culture","relaxation"], "Golden desert dunes, Bedouin hospitality, camel rides, and an unforgettable night under desert stars."),
    d("jebel-akhdar-oman", "Jebel Akhdar", "Oman", "Middle East", 2, 5, 2, ["october","november","march","april"], ["july","august"], ["nature","hiking","culture","photography","relaxation","food"], "Oman's 'Green Mountain' — terraced rose gardens, abandoned villages, dramatic canyons, and cool mountain air."),
  ],

  // ─── Oceania ─────────────────────────────────────────
  "New Zealand": [
    d("queenstown-nz", "Queenstown", "New Zealand", "Oceania", 4, 5, 4, ["december","january","february","march"], ["january","february"], ["adventure","nature","hiking","photography","skiing","food"], "The adventure capital of the world — bungee, skydiving, jet boats, and jaw-dropping lake and mountain scenery."),
    d("auckland-nz", "Auckland", "New Zealand", "Oceania", 4, 5, 5, ["december","january","february","march"], ["january","february"], ["food","culture","nature","beach","sailing","wine"], "The City of Sails — volcanic islands, world-class wine regions, and a multicultural food scene surrounded by harbors."),
    d("rotorua-nz", "Rotorua", "New Zealand", "Oceania", 3, 5, 4, ["december","january","february","march"], ["january","february"], ["nature","culture","adventure","relaxation","geothermal","wildlife"], "Bubbling mud pools, erupting geysers, Māori cultural experiences, and mountain biking through ancient forests."),
  ],
  "Fiji": [
    d("nadi-fiji", "Nadi & Denarau", "Fiji", "Oceania", 3, 4, 3, ["may","june","july","august","september"], ["july","august"], ["beach","relaxation","culture","diving","nature","adventure"], "Gateway to paradise — luxury resorts, traditional Fijian villages, and crystal-clear waters."),
    d("yasawa-fiji", "Yasawa Islands", "Fiji", "Oceania", 3, 4, 2, ["may","june","july","august","september"], ["july","august"], ["beach","nature","relaxation","diving","snorkeling","island"], "Remote island paradise — powdery white beaches, blue lagoons, sea caves, and authentic Fijian hospitality."),
    d("coral-coast-fiji", "Coral Coast", "Fiji", "Oceania", 2, 4, 3, ["may","june","july","august","september"], ["july","august"], ["beach","nature","culture","relaxation","diving","food"], "Fiji's heritage coast — stunning reefs, traditional villages, waterfall hikes, and beautiful sunset beaches."),
  ],
};

// ─── Generic fallback for unlisted countries ──────────

function generateGenericMock(country: string): MockDest[] {
  const base = country.toLowerCase().replace(/\s+/g, "-");
  return [
    d(`${base}-city-1`, `${country} — Top City`, country, "Unknown", 3, 3, 3, ["april","may","september","october"], ["july","august"], ["culture","food","history","art","architecture","shopping"], `Explore the vibrant capital region of ${country} with cultural landmarks, local cuisine, and rich history.`),
    d(`${base}-city-2`, `${country} — Scenic Region`, country, "Unknown", 2, 3, 3, ["may","june","september","october"], ["july","august"], ["nature","food","beach","relaxation","adventure","culture"], `${country}'s most scenic area offers beautiful landscapes, fresh local cuisine, and a relaxed pace of travel.`),
    d(`${base}-city-3`, `${country} — Hidden Gem`, country, "Unknown", 1, 4, 2, ["april","may","september","october"], ["july","august"], ["nature","hiking","culture","food","relaxation","adventure"], `Get off the beaten path in ${country} — traditional villages, local markets, and authentic experiences.`),
  ];
}

function getMockDestinations(input: TripInputData): MockDest[] {
  const country = input.destinationCountry;
  if (country && MOCK_DB[country]) {
    return MOCK_DB[country].slice(0, 3);
  }
  if (country) {
    return generateGenericMock(country);
  }
  // No country specified — pick from global pool
  return [MOCK_DB["Portugal"][0], MOCK_DB["Thailand"][0], MOCK_DB["Mexico"][0]];
}

// ─── Main Mock Generator ──────────────────────────────

export function generateMockTrip(input: TripInputData): DestinationResult[] {
  const mockDestinations = getMockDestinations(input);

  // Smart day allocation: must add up to exactly input.days
  const totalDays = input.days;
  let remaining = totalDays;
  const dayAllocs: number[] = mockDestinations.map((_, i) => {
    if (i === mockDestinations.length - 1) return Math.max(1, remaining);
    const alloc = Math.max(1, Math.round(totalDays / mockDestinations.length));
    remaining -= alloc;
    return alloc;
  });

  return mockDestinations.map((dest, i) => {
    const daysAllocated = dayAllocs[i];

    const scores = calcTripFitScore(input, {
      costIndex: dest.costIndex,
      safetyIndex: dest.safetyIndex,
      infrastructureIdx: dest.infrastructureIdx,
      bestMonths: dest.bestMonths,
      peakMonths: dest.peakMonths,
      continent: dest.continent,
      interests: dest.knownFor,
    });

    const budget = calculateBudget({
      input,
      costIndex: dest.costIndex,
      destContinent: dest.continent,
      peakMonths: dest.peakMonths,
      daysAtDestination: daysAllocated,
    });

    const hasKids = (input.kids ?? 0) > 0;

    const result = {
      destinationSlug: dest.slug,
      name: dest.name,
      country: dest.country,
      continent: dest.continent,
      rank: i + 1,
      daysAllocated,
      scores,
      estimatedTotal: {
        min: budget.totalMin,
        realistic: budget.totalRealistic,
        premium: budget.totalPremium,
      },
      budgetBreakdown: budget.items,
      itinerary: Array.from({ length: daysAllocated }, (_, dayIdx) => {
        const isFirst = dayIdx === 0;
        const isLast = dayIdx === daysAllocated - 1;
        const themes = hasKids
          ? ["Arrival & Family Fun", "Family Adventure Day", "Culture & Discovery", "Nature & Relaxation", "Farewell Day"]
          : ["Arrival & Neighborhood Discovery", "Deep Cultural Immersion", "Local Flavors & Hidden Gems", "Adventure & Exploration", "Hidden Gems & Departure"];
        return {
          dayNumber: dayIdx + 1,
          theme: isFirst ? themes[0] : isLast ? themes[themes.length - 1] : themes[(dayIdx % (themes.length - 2)) + 1],
          summary: `Day ${dayIdx + 1} exploring ${dest.name} — est. $95 per person`,
          items: [
            { orderIndex: 0, timeSlot: isFirst ? "11:00-12:30" : "09:00-10:00", type: "meal" as const, title: isFirst ? "Arrival & first meal" : (hasKids ? "Family breakfast" : "Breakfast at a local café"), description: isFirst ? `Arrive in ${dest.name} and grab your first local meal.` : `Start the day with a hearty breakfast.${hasKids ? " Kid-friendly options available." : ""}`, location: `${dest.name} Center`, estimatedCost: 15, duration: isFirst ? 90 : 60 },
            { orderIndex: 1, timeSlot: isFirst ? "13:00-15:00" : "10:30-12:30", type: "activity" as const, title: hasKids ? `Family-friendly tour of ${dest.name}` : `Morning exploration in ${dest.name}`, description: `${hasKids ? "Kid-friendly" : "Guided"} walking tour of the historic center.`, location: `${dest.name} Historic Center`, estimatedCost: 20, duration: 120, tip: hasKids ? "Bring snacks and water for the kids" : "Wear comfortable walking shoes" },
            { orderIndex: 2, timeSlot: "12:30-13:45", type: "meal" as const, title: hasKids ? "Family lunch at local favorite" : "Lunch at local favorite", description: `Authentic local cuisine.${hasKids ? " Kids' menu available." : ""}`, location: `${dest.name} Food District`, estimatedCost: 25, duration: 75 },
            { orderIndex: 3, timeSlot: "14:30-17:00", type: "activity" as const, title: hasKids ? "Afternoon family activity" : "Afternoon cultural experience", description: hasKids ? "Visit a family-friendly attraction." : "Visit a major cultural site or museum.", location: `${dest.name} Cultural Quarter`, estimatedCost: 25, duration: 150 },
            { orderIndex: 4, timeSlot: hasKids ? "18:00-19:30" : "19:00-21:00", type: "meal" as const, title: hasKids ? "Early family dinner" : "Dinner at recommended restaurant", description: hasKids ? "Relaxed family dinner — early seating works best with kids." : "End the day with a memorable dinner.", location: `${dest.name} Dining District`, estimatedCost: 35, duration: hasKids ? 75 : 120, tip: hasKids ? "Book early — 6 PM works best with kids" : "Make reservations in advance during peak season" },
          ],
        };
      }),
      accommodations: [
        { name: `Boutique Hotel ${dest.name}`, type: "hotel" as const, pricePerNight: Math.round(budget.items.find((b) => b.category === "accommodation")?.amount.realistic ?? 80 / daysAllocated), rating: 4.3, neighborhood: `${dest.name} Center`, whyRecommended: "Great location, excellent reviews, good value for the quality." },
        { name: `Budget Stay ${dest.name}`, type: "hostel" as const, pricePerNight: Math.round((budget.items.find((b) => b.category === "accommodation")?.amount.min ?? 40) / Math.max(1, daysAllocated)), rating: 4.0, neighborhood: `${dest.name} Old Town`, whyRecommended: "Affordable option with great location and social atmosphere." },
        { name: `${dest.name} Luxury Suites`, type: "hotel" as const, pricePerNight: Math.round((budget.items.find((b) => b.category === "accommodation")?.amount.premium ?? 200) / Math.max(1, daysAllocated)), rating: 4.7, neighborhood: `${dest.name} Premium District`, whyRecommended: "Premium experience with top-notch amenities and service." },
      ],
      restaurants: [
        { name: `Local Kitchen ${dest.name}`, cuisine: "Local", priceLevel: 2 as const, meal: "dinner" as const, whyRecommended: "Authentic local flavors with a modern twist.", neighborhood: `${dest.name} Old Town` },
        { name: `Morning Café ${dest.name}`, cuisine: "Café", priceLevel: 1 as const, meal: "breakfast" as const, whyRecommended: "Best coffee and fresh pastries in the neighborhood.", neighborhood: `${dest.name} Center` },
        { name: `Street Food Market`, cuisine: "Street Food", priceLevel: 1 as const, meal: "lunch" as const, whyRecommended: "Multiple stalls with incredible variety — the locals' favorite lunch spot.", neighborhood: `${dest.name} Market Quarter` },
        { name: `Fine Dining ${dest.name}`, cuisine: "Contemporary", priceLevel: 3 as const, meal: "dinner" as const, whyRecommended: "Special occasion restaurant with stunning ambiance and creative menu.", neighborhood: `${dest.name} Waterfront` },
      ],
      explanation: dest.whyThisDestination,
      whyThisDestination: dest.whyThisDestination,
    } as DestinationResult;
    return enrichDestinationWithConfidence({
      destination: result,
      input,
      source: {
        name: dest.name,
        country: dest.country,
        continent: dest.continent,
        costIndex: dest.costIndex,
        safetyIndex: dest.safetyIndex,
        infrastructureIdx: dest.infrastructureIdx,
        bestMonths: dest.bestMonths,
        peakMonths: dest.peakMonths,
        knownFor: dest.knownFor,
        daysAllocated,
      },
    });
  });
}
