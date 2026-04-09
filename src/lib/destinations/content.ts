export interface DestinationContent {
  code: string;
  tagline: string;
  description: string;
  highlights: { title: string; description: string; icon: string }[];
  sampleItinerary: { day: number; title: string; activities: string[] }[];
  facts: { label: string; value: string }[];
  bestTime: string;
  budgetRange: string;
  imageUrl: string;
}

export const destinationContent: Record<string, DestinationContent> = {
  JP: {
    code: "JP",
    tagline: "Ancient temples meet neon-lit streets",
    description:
      "Japan is a mesmerizing blend of ancient traditions and cutting-edge modernity. From the serene temples of Kyoto to the electric energy of Tokyo, every corner offers a unique experience. World-class cuisine, efficient bullet trains, and unmatched hospitality make it a dream destination.",
    highlights: [
      { title: "Tokyo", description: "Shibuya crossing, Tsukiji fish market, Akihabara tech district, and world-class ramen", icon: "🏙️" },
      { title: "Kyoto", description: "Over 2,000 temples, bamboo groves, geisha district, and traditional tea ceremonies", icon: "⛩️" },
      { title: "Osaka", description: "Street food capital of Japan — takoyaki, okonomiyaki, and Dotonbori nightlife", icon: "🍜" },
      { title: "Mount Fuji", description: "Japan's iconic peak with stunning views, hiking trails, and hot spring resorts", icon: "🗻" },
    ],
    sampleItinerary: [
      { day: 1, title: "Tokyo Arrival", activities: ["Arrive at Narita/Haneda", "Check in to Shinjuku hotel", "Evening walk through Shibuya & Harajuku"] },
      { day: 2, title: "Tokyo Exploration", activities: ["Tsukiji Outer Market breakfast", "Senso-ji Temple in Asakusa", "Akihabara electronics district", "Izakaya dinner in Shinjuku"] },
      { day: 3, title: "Day Trip to Hakone", activities: ["Bullet train to Hakone", "Lake Ashi cruise with Fuji views", "Open-air hot spring (onsen)", "Return to Tokyo"] },
      { day: 4, title: "Kyoto Temples", activities: ["Shinkansen to Kyoto", "Fushimi Inari 10,000 torii gates", "Kinkaku-ji Golden Pavilion", "Gion geisha district evening walk"] },
      { day: 5, title: "Kyoto & Nara", activities: ["Arashiyama Bamboo Grove", "Day trip to Nara deer park", "Traditional kaiseki dinner", "Night bus or train to Osaka"] },
      { day: 6, title: "Osaka Food Tour", activities: ["Dotonbori street food crawl", "Osaka Castle", "Shinsekai neighborhood", "Takoyaki and okonomiyaki feast"] },
      { day: 7, title: "Departure", activities: ["Last-minute shopping in Umeda", "Fly out from Kansai International"] },
    ],
    facts: [
      { label: "Currency", value: "Japanese Yen (JPY)" },
      { label: "Language", value: "Japanese" },
      { label: "Best Months", value: "March-May, Oct-Nov" },
      { label: "Avg Budget/Day", value: "$100-200" },
      { label: "Visa", value: "Visa-free for most countries (90 days)" },
      { label: "Safety", value: "Very Safe" },
    ],
    bestTime: "Cherry blossom season (late March to mid-April) or autumn foliage (October-November)",
    budgetRange: "$1,500 - $4,000 for 7 days",
    imageUrl: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=1200&h=630&fit=crop",
  },
  FR: {
    code: "FR",
    tagline: "Art, wine, and joie de vivre",
    description:
      "France captivates with its world-renowned cuisine, stunning architecture, and rich cultural heritage. Paris alone could fill weeks of exploration, but venture beyond to the lavender fields of Provence, the châteaux of the Loire Valley, and the glamorous French Riviera.",
    highlights: [
      { title: "Paris", description: "Eiffel Tower, Louvre, Montmartre, Seine river cruises, and legendary patisseries", icon: "🗼" },
      { title: "Provence", description: "Lavender fields, hilltop villages, rosé wine, and Mediterranean light", icon: "💜" },
      { title: "French Riviera", description: "Nice, Cannes, Monaco — azure coastline, yacht-dotted harbors, and beach clubs", icon: "🏖️" },
      { title: "Loire Valley", description: "Fairy-tale châteaux, world-class vineyards, and cycling through the countryside", icon: "🏰" },
    ],
    sampleItinerary: [
      { day: 1, title: "Paris Arrival", activities: ["Arrive at CDG", "Walk along the Seine", "Dinner in Le Marais"] },
      { day: 2, title: "Iconic Paris", activities: ["Eiffel Tower sunrise", "Louvre Museum", "Luxembourg Gardens", "Montmartre sunset"] },
      { day: 3, title: "Versailles Day Trip", activities: ["Palace of Versailles", "Marie Antoinette's Estate", "Gardens and fountains", "Crêpes in Saint-Germain"] },
      { day: 4, title: "Train to Provence", activities: ["TGV to Avignon", "Pont du Gard", "Lavender fields (seasonal)", "Provençal dinner"] },
      { day: 5, title: "Côte d'Azur", activities: ["Nice Old Town & Promenade", "Beach time", "Day trip to Èze village", "Seafood dinner at the port"] },
      { day: 6, title: "Wine Country", activities: ["Visit local vineyard", "Wine tasting", "Village market shopping", "Farewell dinner"] },
      { day: 7, title: "Departure", activities: ["Morning café au lait", "Fly out from Nice or return to Paris"] },
    ],
    facts: [
      { label: "Currency", value: "Euro (EUR)" },
      { label: "Language", value: "French" },
      { label: "Best Months", value: "April-June, Sept-Oct" },
      { label: "Avg Budget/Day", value: "$120-250" },
      { label: "Visa", value: "Schengen visa / visa-free for many" },
      { label: "Safety", value: "Safe" },
    ],
    bestTime: "Late spring (May-June) for pleasant weather and fewer crowds",
    budgetRange: "$2,000 - $5,000 for 7 days",
    imageUrl: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=1200&h=630&fit=crop",
  },
  IT: {
    code: "IT",
    tagline: "Where every meal is a masterpiece",
    description:
      "Italy is a feast for all senses — Renaissance art in Florence, ancient ruins in Rome, romantic canals in Venice, and the best food on Earth. Every region has its own character, dialect, and culinary tradition.",
    highlights: [
      { title: "Rome", description: "Colosseum, Vatican City, Trevi Fountain, and pasta carbonara at every corner", icon: "🏛️" },
      { title: "Florence", description: "Uffizi Gallery, Duomo, Ponte Vecchio, and Tuscan wine country", icon: "🎨" },
      { title: "Venice", description: "Gondola rides, St. Mark's Square, Murano glass, and aperitivo by the canal", icon: "🚣" },
      { title: "Amalfi Coast", description: "Dramatic clifftop villages, turquoise waters, limoncello, and coastal drives", icon: "🌊" },
    ],
    sampleItinerary: [
      { day: 1, title: "Rome Arrival", activities: ["Arrive at Fiumicino", "Evening walk to Trevi Fountain", "Dinner in Trastevere"] },
      { day: 2, title: "Ancient Rome", activities: ["Colosseum & Roman Forum", "Palatine Hill", "Pantheon", "Gelato tour"] },
      { day: 3, title: "Vatican & Beyond", activities: ["Vatican Museums & Sistine Chapel", "St. Peter's Basilica", "Piazza Navona", "Rooftop aperitivo"] },
      { day: 4, title: "Florence", activities: ["High-speed train to Florence", "Uffizi Gallery", "Ponte Vecchio", "Bistecca alla fiorentina dinner"] },
      { day: 5, title: "Tuscany Day Trip", activities: ["Wine tasting in Chianti", "San Gimignano medieval towers", "Olive oil farm visit", "Sunset over the hills"] },
      { day: 6, title: "Venice", activities: ["Train to Venice", "St. Mark's Square", "Gondola ride", "Cicchetti crawl"] },
      { day: 7, title: "Departure", activities: ["Morning espresso by the canal", "Fly out from Venice Marco Polo"] },
    ],
    facts: [
      { label: "Currency", value: "Euro (EUR)" },
      { label: "Language", value: "Italian" },
      { label: "Best Months", value: "April-June, Sept-Oct" },
      { label: "Avg Budget/Day", value: "$100-220" },
      { label: "Visa", value: "Schengen visa / visa-free for many" },
      { label: "Safety", value: "Safe" },
    ],
    bestTime: "September-October for warm weather, fewer tourists, and harvest season",
    budgetRange: "$1,800 - $4,500 for 7 days",
    imageUrl: "https://images.unsplash.com/photo-1523906834658-6e24ef2386f9?w=1200&h=630&fit=crop",
  },
  TH: {
    code: "TH",
    tagline: "The Land of Smiles awaits",
    description:
      "Thailand delivers tropical beaches, ancient temples, legendary street food, and warm hospitality at incredible value. From Bangkok's chaos to island paradise, it's the ultimate Southeast Asian adventure.",
    highlights: [
      { title: "Bangkok", description: "Grand Palace, floating markets, rooftop bars, and the best street food in the world", icon: "🏙️" },
      { title: "Chiang Mai", description: "300+ temples, night bazaars, cooking classes, and mountain trekking", icon: "⛰️" },
      { title: "Thai Islands", description: "Koh Phi Phi, Koh Samui, Koh Lanta — crystal water, diving, and beach parties", icon: "🏝️" },
      { title: "Ayutthaya", description: "Ancient capital ruins, temple complexes, and river cruises from Bangkok", icon: "🛕" },
    ],
    sampleItinerary: [
      { day: 1, title: "Bangkok Arrival", activities: ["Arrive at BKK", "Khao San Road", "Pad Thai street dinner"] },
      { day: 2, title: "Bangkok Temples", activities: ["Grand Palace & Wat Phra Kaew", "Wat Pho reclining Buddha", "Chao Phraya river boat", "Chinatown night food tour"] },
      { day: 3, title: "Floating Markets", activities: ["Damnoen Saduak Floating Market", "Maeklong Railway Market", "Thai massage", "Rooftop sunset bar"] },
      { day: 4, title: "Fly to Chiang Mai", activities: ["Morning flight north", "Doi Suthep Temple", "Night Bazaar shopping", "Khao Soi noodle soup"] },
      { day: 5, title: "Chiang Mai Culture", activities: ["Thai cooking class", "Old City temple walk", "Sunday walking street market"] },
      { day: 6, title: "Island Time", activities: ["Fly to Krabi or Koh Samui", "Beach and snorkeling", "Seafood dinner on the sand"] },
      { day: 7, title: "Departure", activities: ["Morning beach swim", "Fly out from island airport"] },
    ],
    facts: [
      { label: "Currency", value: "Thai Baht (THB)" },
      { label: "Language", value: "Thai" },
      { label: "Best Months", value: "Nov-Feb (dry season)" },
      { label: "Avg Budget/Day", value: "$40-100" },
      { label: "Visa", value: "Visa-free 30-60 days for most" },
      { label: "Safety", value: "Safe" },
    ],
    bestTime: "November to February for cool, dry weather",
    budgetRange: "$800 - $2,500 for 7 days",
    imageUrl: "https://images.unsplash.com/photo-1528181304800-259b08848526?w=1200&h=630&fit=crop",
  },
  ES: {
    code: "ES",
    tagline: "Passion, tapas, and endless sunshine",
    description:
      "Spain pulsates with energy — from flamenco in Seville to Gaudí's Barcelona, late-night tapas crawls, and sun-drenched beaches. Every region has its own identity, cuisine, and rhythm.",
    highlights: [
      { title: "Barcelona", description: "Sagrada Familia, Park Güell, La Rambla, beach, and legendary nightlife", icon: "🎭" },
      { title: "Madrid", description: "Prado Museum, Retiro Park, tapas in La Latina, and vibrant plazas", icon: "🏛️" },
      { title: "Seville", description: "Flamenco shows, Alcázar palace, orange tree-lined streets, and churros", icon: "💃" },
      { title: "San Sebastián", description: "Michelin-star capital, pintxos bars, surfing, and Basque culture", icon: "🍷" },
    ],
    sampleItinerary: [
      { day: 1, title: "Barcelona Arrival", activities: ["Arrive at BCN", "Walk La Rambla", "Tapas dinner in Gothic Quarter"] },
      { day: 2, title: "Gaudí Day", activities: ["Sagrada Familia", "Park Güell", "Casa Batlló", "Barceloneta Beach sunset"] },
      { day: 3, title: "Train to Madrid", activities: ["AVE high-speed to Madrid", "Prado Museum", "Retiro Park", "La Latina tapas crawl"] },
      { day: 4, title: "Madrid Culture", activities: ["Royal Palace", "Mercado de San Miguel", "Flamenco show", "Late dinner at midnight (like a local)"] },
      { day: 5, title: "Seville", activities: ["AVE to Seville", "Real Alcázar", "Cathedral & Giralda", "Plaza de España sunset"] },
      { day: 6, title: "Seville & Beyond", activities: ["Triana neighborhood", "Orange wine tasting", "Flamenco in Triana", "River Guadalquivir walk"] },
      { day: 7, title: "Departure", activities: ["Morning churros con chocolate", "Fly out from Seville"] },
    ],
    facts: [
      { label: "Currency", value: "Euro (EUR)" },
      { label: "Language", value: "Spanish" },
      { label: "Best Months", value: "April-June, Sept-Oct" },
      { label: "Avg Budget/Day", value: "$80-180" },
      { label: "Visa", value: "Schengen visa / visa-free for many" },
      { label: "Safety", value: "Safe" },
    ],
    bestTime: "May-June or September-October for warm weather without extreme heat",
    budgetRange: "$1,500 - $3,500 for 7 days",
    imageUrl: "https://images.unsplash.com/photo-1543783207-ec64e4d95325?w=1200&h=630&fit=crop",
  },
  GR: {
    code: "GR",
    tagline: "Where mythology meets the Mediterranean",
    description:
      "Greece offers whitewashed islands, ancient ruins, turquoise seas, and some of the most photogenic landscapes on Earth. Affordable, friendly, and endlessly beautiful.",
    highlights: [
      { title: "Santorini", description: "Iconic blue domes, caldera sunsets, wine tasting, and volcanic beaches", icon: "🌅" },
      { title: "Athens", description: "Acropolis, Parthenon, Plaka neighborhood, and bustling street markets", icon: "🏛️" },
      { title: "Mykonos", description: "Windmills, beach clubs, Little Venice, and vibrant nightlife", icon: "🎉" },
      { title: "Crete", description: "Largest Greek island — gorges, beaches, Minoan ruins, and authentic cuisine", icon: "🏝️" },
    ],
    sampleItinerary: [
      { day: 1, title: "Athens Arrival", activities: ["Arrive at ATH", "Plaka neighborhood walk", "Rooftop dinner with Acropolis view"] },
      { day: 2, title: "Ancient Athens", activities: ["Acropolis & Parthenon", "Ancient Agora", "National Archaeological Museum", "Monastiraki flea market"] },
      { day: 3, title: "Ferry to Santorini", activities: ["Morning ferry", "Arrive in Fira", "Caldera walk to Oia", "Famous Oia sunset"] },
      { day: 4, title: "Santorini", activities: ["Red Beach", "Wine tasting tour", "Ammoudi Bay seafood lunch", "Blue dome photo spots"] },
      { day: 5, title: "Mykonos", activities: ["Ferry to Mykonos", "Little Venice", "Windmills", "Beach club afternoon"] },
      { day: 6, title: "Mykonos & Return", activities: ["Paradise Beach", "Old Town shopping", "Greek taverna farewell dinner"] },
      { day: 7, title: "Departure", activities: ["Morning swim", "Ferry or fly back to Athens", "Departure"] },
    ],
    facts: [
      { label: "Currency", value: "Euro (EUR)" },
      { label: "Language", value: "Greek" },
      { label: "Best Months", value: "May-June, Sept-Oct" },
      { label: "Avg Budget/Day", value: "$80-180" },
      { label: "Visa", value: "Schengen visa / visa-free for many" },
      { label: "Safety", value: "Very Safe" },
    ],
    bestTime: "Late May to June or September for warm seas and thin crowds",
    budgetRange: "$1,500 - $4,000 for 7 days",
    imageUrl: "https://images.unsplash.com/photo-1533105079780-92b9be482077?w=1200&h=630&fit=crop",
  },
  MX: {
    code: "MX",
    tagline: "Vibrant culture, ancient wonders, and incredible food",
    description:
      "Mexico is a kaleidoscope of color, flavor, and history. From ancient Mayan ruins to vibrant cities, pristine Caribbean beaches to mountain villages, it delivers adventure at every budget level.",
    highlights: [
      { title: "Mexico City", description: "World-class museums, street tacos, Frida Kahlo's house, and buzzing neighborhoods", icon: "🌮" },
      { title: "Cancún & Riviera Maya", description: "Caribbean beaches, cenotes, Chichén Itzá, and all-inclusive resorts", icon: "🏖️" },
      { title: "Oaxaca", description: "Mezcal capital, indigenous culture, incredible mole, and Monte Albán ruins", icon: "🎨" },
      { title: "Tulum", description: "Clifftop Mayan ruins, bohemian beach clubs, cenote swimming, and jungle yoga", icon: "🧘" },
    ],
    sampleItinerary: [
      { day: 1, title: "Mexico City Arrival", activities: ["Arrive at MEX", "Zócalo & Historic Center", "Street taco dinner"] },
      { day: 2, title: "CDMX Culture", activities: ["National Museum of Anthropology", "Chapultepec Castle", "Roma/Condesa neighborhood", "Mezcal bar"] },
      { day: 3, title: "Frida & Coyoacán", activities: ["Frida Kahlo Museum", "Coyoacán market", "Xochimilco floating gardens", "Churros at El Moro"] },
      { day: 4, title: "Fly to Cancún", activities: ["Morning flight", "Beach afternoon", "Hotel zone dinner"] },
      { day: 5, title: "Chichén Itzá", activities: ["Early morning visit to ruins", "Cenote swim", "Valladolid colonial town", "Return to coast"] },
      { day: 6, title: "Tulum", activities: ["Tulum cliff ruins", "Beach club", "Cenote Dos Ojos", "Beachfront dinner"] },
      { day: 7, title: "Departure", activities: ["Sunrise beach walk", "Fly out from Cancún"] },
    ],
    facts: [
      { label: "Currency", value: "Mexican Peso (MXN)" },
      { label: "Language", value: "Spanish" },
      { label: "Best Months", value: "Nov-April (dry season)" },
      { label: "Avg Budget/Day", value: "$50-150" },
      { label: "Visa", value: "Visa-free for most (180 days)" },
      { label: "Safety", value: "Safe in tourist areas" },
    ],
    bestTime: "November to April for dry weather across most regions",
    budgetRange: "$1,000 - $3,000 for 7 days",
    imageUrl: "https://images.unsplash.com/photo-1518638150340-f706e86654de?w=1200&h=630&fit=crop",
  },
  PT: {
    code: "PT",
    tagline: "Europe's best-kept affordable secret",
    description:
      "Portugal punches above its weight — stunning coastlines, world-class wine, pastel de nata at every corner, and some of the friendliest people in Europe. All at prices that make other Western European capitals jealous.",
    highlights: [
      { title: "Lisbon", description: "Tram 28, Alfama district, Time Out Market, fado music, and pastéis de nata", icon: "🚃" },
      { title: "Porto", description: "Port wine cellars, Ribeira district, Livraria Lello, and azulejo tiles everywhere", icon: "🍷" },
      { title: "Algarve", description: "Dramatic sea cliffs, golden beaches, hidden grottoes, and fresh seafood", icon: "🏖️" },
      { title: "Sintra", description: "Fairy-tale palaces, misty forests, and colorful Pena Palace on the hilltop", icon: "🏰" },
    ],
    sampleItinerary: [
      { day: 1, title: "Lisbon Arrival", activities: ["Arrive at LIS", "Alfama neighborhood walk", "Fado dinner in Bairro Alto"] },
      { day: 2, title: "Lisbon Highlights", activities: ["Belém Tower & Pastéis de Belém", "Tram 28 ride", "Time Out Market lunch", "Sunset at Miradouro da Graça"] },
      { day: 3, title: "Sintra Day Trip", activities: ["Train to Sintra", "Pena Palace", "Quinta da Regaleira", "Return for Lisbon nightlife"] },
      { day: 4, title: "Train to Porto", activities: ["Scenic train along the coast", "Ribeira riverfront walk", "Port wine tasting in Vila Nova de Gaia"] },
      { day: 5, title: "Porto Exploration", activities: ["Livraria Lello", "São Bento Station tiles", "Francesinha sandwich lunch", "Clérigos Tower"] },
      { day: 6, title: "Douro Valley", activities: ["Day trip to wine country", "River cruise", "Vineyard lunch", "Return to Porto"] },
      { day: 7, title: "Departure", activities: ["Morning pastel de nata", "Fly out from Porto"] },
    ],
    facts: [
      { label: "Currency", value: "Euro (EUR)" },
      { label: "Language", value: "Portuguese" },
      { label: "Best Months", value: "May-Oct" },
      { label: "Avg Budget/Day", value: "$70-150" },
      { label: "Visa", value: "Schengen visa / visa-free for many" },
      { label: "Safety", value: "Very Safe" },
    ],
    bestTime: "May to September for sunshine and beach weather",
    budgetRange: "$1,200 - $3,000 for 7 days",
    imageUrl: "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=1200&h=630&fit=crop",
  },
  ID: {
    code: "ID",
    tagline: "17,000 islands of paradise",
    description:
      "Indonesia offers extraordinary diversity — Bali's spiritual retreats, Komodo's dragons, Raja Ampat's diving, and Java's ancient temples. Budget-friendly luxury, world-class surfing, and warm hospitality await.",
    highlights: [
      { title: "Bali", description: "Rice terraces, temple ceremonies, surf breaks, yoga retreats, and beach clubs", icon: "🌴" },
      { title: "Yogyakarta", description: "Borobudur and Prambanan temples, batik art, and Javanese culture", icon: "🛕" },
      { title: "Komodo", description: "Komodo dragons, pink beaches, manta ray diving, and island hopping", icon: "🦎" },
      { title: "Nusa Penida", description: "Dramatic cliffs, Kelingking Beach, crystal bay snorkeling, and manta rays", icon: "🏝️" },
    ],
    sampleItinerary: [
      { day: 1, title: "Bali Arrival", activities: ["Arrive at DPS", "Seminyak beach sunset", "Balinese dinner"] },
      { day: 2, title: "Ubud Culture", activities: ["Tegallalang Rice Terraces", "Ubud Monkey Forest", "Art galleries", "Dance performance"] },
      { day: 3, title: "Bali Temples", activities: ["Tirta Empul water temple", "Mount Batur sunrise trek (optional)", "Waterfall swim", "Spa treatment"] },
      { day: 4, title: "Nusa Penida", activities: ["Fast boat to Nusa Penida", "Kelingking Beach viewpoint", "Angel's Billabong", "Crystal Bay snorkeling"] },
      { day: 5, title: "Beach & Surf", activities: ["Return to Bali", "Uluwatu surf lesson", "Uluwatu Temple sunset", "Jimbaran Bay seafood BBQ"] },
      { day: 6, title: "Chill Day", activities: ["Beach club in Canggu", "Yoga class", "Tanah Lot Temple sunset", "Farewell dinner"] },
      { day: 7, title: "Departure", activities: ["Morning smoothie bowl", "Fly out from Bali"] },
    ],
    facts: [
      { label: "Currency", value: "Indonesian Rupiah (IDR)" },
      { label: "Language", value: "Bahasa Indonesia" },
      { label: "Best Months", value: "April-Oct (dry season)" },
      { label: "Avg Budget/Day", value: "$40-120" },
      { label: "Visa", value: "Visa on arrival (30 days)" },
      { label: "Safety", value: "Safe in tourist areas" },
    ],
    bestTime: "April to October for dry season across most islands",
    budgetRange: "$800 - $2,500 for 7 days",
    imageUrl: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=1200&h=630&fit=crop",
  },
  TR: {
    code: "TR",
    tagline: "Where East meets West",
    description:
      "Turkey bridges continents and cultures — Byzantine mosaics in Istanbul, fairy chimneys in Cappadocia, turquoise coasts, and bazaars overflowing with spices. Incredible value with five-star experiences at three-star prices.",
    highlights: [
      { title: "Istanbul", description: "Hagia Sophia, Blue Mosque, Grand Bazaar, Bosphorus cruise, and Turkish breakfast", icon: "🕌" },
      { title: "Cappadocia", description: "Hot air balloons, cave hotels, underground cities, and moonscape valleys", icon: "🎈" },
      { title: "Pamukkale", description: "White travertine terraces, thermal pools, and ancient Hierapolis ruins", icon: "♨️" },
      { title: "Antalya Coast", description: "Turquoise Riviera, ancient Lycian ruins, boat trips, and Mediterranean cuisine", icon: "⛵" },
    ],
    sampleItinerary: [
      { day: 1, title: "Istanbul Arrival", activities: ["Arrive at IST", "Sultanahmet walk", "Turkish dinner with live music"] },
      { day: 2, title: "Historic Istanbul", activities: ["Hagia Sophia", "Blue Mosque", "Basilica Cistern", "Grand Bazaar shopping"] },
      { day: 3, title: "Bosphorus & Beyond", activities: ["Bosphorus cruise", "Spice Bazaar", "Istiklal Street", "Turkish bath (hamam)"] },
      { day: 4, title: "Fly to Cappadocia", activities: ["Morning flight", "Göreme Open Air Museum", "Underground city", "Cave hotel check-in"] },
      { day: 5, title: "Cappadocia Magic", activities: ["Hot air balloon at sunrise", "Rose Valley hike", "Pottery workshop", "Sunset at castle point"] },
      { day: 6, title: "Pamukkale", activities: ["Fly or drive to Pamukkale", "White terraces", "Cleopatra's Pool", "Hierapolis ruins"] },
      { day: 7, title: "Departure", activities: ["Morning tea and simit", "Fly out to Istanbul and connect home"] },
    ],
    facts: [
      { label: "Currency", value: "Turkish Lira (TRY)" },
      { label: "Language", value: "Turkish" },
      { label: "Best Months", value: "April-June, Sept-Nov" },
      { label: "Avg Budget/Day", value: "$50-130" },
      { label: "Visa", value: "E-visa for most countries" },
      { label: "Safety", value: "Safe in tourist areas" },
    ],
    bestTime: "April to June or September to November for mild weather",
    budgetRange: "$1,000 - $3,000 for 7 days",
    imageUrl: "https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=1200&h=630&fit=crop",
  },
  AU: {
    code: "AU",
    tagline: "Adventure on a continental scale",
    description:
      "Australia delivers everything — iconic Sydney Harbor, the Great Barrier Reef, vast outback, world-class wine regions, and wildlife found nowhere else on Earth. Big distances, but every destination is worth the journey.",
    highlights: [
      { title: "Sydney", description: "Opera House, Harbour Bridge, Bondi Beach, and harborside dining", icon: "🏗️" },
      { title: "Great Barrier Reef", description: "World's largest coral reef — snorkeling, diving, and island hopping", icon: "🐠" },
      { title: "Melbourne", description: "Coffee culture capital, street art, rooftop bars, and the Great Ocean Road", icon: "☕" },
      { title: "Uluru", description: "Sacred red monolith, outback sunset, Aboriginal culture, and star gazing", icon: "🏜️" },
    ],
    sampleItinerary: [
      { day: 1, title: "Sydney Arrival", activities: ["Arrive at SYD", "Opera House & Harbour walk", "Dinner at The Rocks"] },
      { day: 2, title: "Sydney Beaches", activities: ["Bondi to Coogee coastal walk", "Surf lesson", "Taronga Zoo ferry", "Sunset from Mrs Macquarie's Chair"] },
      { day: 3, title: "Blue Mountains", activities: ["Day trip to Blue Mountains", "Three Sisters lookout", "Scenic railway", "Bush walk"] },
      { day: 4, title: "Fly to Cairns", activities: ["Morning flight", "Great Barrier Reef snorkeling trip", "Tropical seafood dinner"] },
      { day: 5, title: "Daintree Rainforest", activities: ["Oldest rainforest in the world", "Crocodile river cruise", "Cape Tribulation beach", "Night wildlife tour"] },
      { day: 6, title: "Fly to Melbourne", activities: ["Arrive Melbourne", "Laneways & street art", "Coffee culture tour", "Rooftop bar"] },
      { day: 7, title: "Departure", activities: ["Queen Victoria Market", "Fly out from Melbourne"] },
    ],
    facts: [
      { label: "Currency", value: "Australian Dollar (AUD)" },
      { label: "Language", value: "English" },
      { label: "Best Months", value: "Sept-Nov, March-May" },
      { label: "Avg Budget/Day", value: "$120-250" },
      { label: "Visa", value: "ETA visa for most" },
      { label: "Safety", value: "Very Safe" },
    ],
    bestTime: "September to November (spring) or March to May (autumn)",
    budgetRange: "$2,500 - $6,000 for 7 days",
    imageUrl: "https://images.unsplash.com/photo-1523482580672-f109ba8cb9be?w=1200&h=630&fit=crop",
  },
  US: {
    code: "US",
    tagline: "Endless diversity from coast to coast",
    description:
      "The United States spans every landscape and culture imaginable — New York's skyline, California's coast, national parks that take your breath away, and cities with their own distinct personalities and food scenes.",
    highlights: [
      { title: "New York City", description: "Times Square, Central Park, Brooklyn Bridge, Broadway, and pizza at every corner", icon: "🗽" },
      { title: "California", description: "San Francisco, LA, Pacific Coast Highway, Yosemite, and wine country", icon: "🌉" },
      { title: "National Parks", description: "Grand Canyon, Yellowstone, Zion, Glacier — America's greatest treasures", icon: "🏞️" },
      { title: "Hawaii", description: "Volcanic beaches, surf culture, Na Pali Coast, and aloha spirit", icon: "🌺" },
    ],
    sampleItinerary: [
      { day: 1, title: "NYC Arrival", activities: ["Arrive at JFK", "Times Square walk", "Brooklyn pizza dinner"] },
      { day: 2, title: "Manhattan", activities: ["Statue of Liberty ferry", "9/11 Memorial", "Central Park", "Broadway show"] },
      { day: 3, title: "Brooklyn & Beyond", activities: ["Brooklyn Bridge walk", "DUMBO", "Williamsburg brunch", "High Line park"] },
      { day: 4, title: "Fly to San Francisco", activities: ["Morning flight", "Golden Gate Bridge", "Fisherman's Wharf", "Chinatown dinner"] },
      { day: 5, title: "California Coast", activities: ["Drive to Monterey", "17-Mile Drive", "Big Sur", "Wine tasting in Paso Robles"] },
      { day: 6, title: "Los Angeles", activities: ["Hollywood sign hike", "Venice Beach", "Getty Museum", "Santa Monica Pier sunset"] },
      { day: 7, title: "Departure", activities: ["In-N-Out Burger breakfast", "Fly out from LAX"] },
    ],
    facts: [
      { label: "Currency", value: "US Dollar (USD)" },
      { label: "Language", value: "English" },
      { label: "Best Months", value: "Varies by region" },
      { label: "Avg Budget/Day", value: "$120-300" },
      { label: "Visa", value: "ESTA for visa waiver countries" },
      { label: "Safety", value: "Generally Safe" },
    ],
    bestTime: "Depends on region — spring/fall for most, summer for national parks",
    budgetRange: "$2,000 - $5,000 for 7 days",
    imageUrl: "https://images.unsplash.com/photo-1485738422979-f5c462d49f04?w=1200&h=630&fit=crop",
  },
};

export function getDestinationContent(code: string): DestinationContent | undefined {
  return destinationContent[code.toUpperCase()];
}

export function getAllDestinationCodes(): string[] {
  return Object.keys(destinationContent);
}
