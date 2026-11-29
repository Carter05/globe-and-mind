# Makes data/facts.js: "Did you know?" fun facts for the fact cards.
# Each fact has a source link (a Wikipedia article) and a "check" word or number from
# the fact that must appear in that article. Run with --check to download every source
# and confirm the link works and the article mentions the check (needs internet):
#   python3 tools/make-facts.py --check
# Only facts we're confident are true and still current are included; countries we
# weren't sure about are simply left out (their card shows the quick facts only).

import json
import sys
import urllib.parse
import urllib.error
import urllib.request

W = "https://en.wikipedia.org/wiki/"

# code: [(fact, Wikipedia article, check word that must appear in the article)]
FACTS = {
    "AFG": [("Band-e Amir, a chain of deep blue lakes, became Afghanistan's first national park in 2009.", "Band-e_Amir_National_Park", "2009")],
    "ALB": [("Butrint has ruins from Greek, Roman, Byzantine and Venetian times, and is a UNESCO World Heritage Site.", "Butrint", "UNESCO")],
    "DZA": [("Algeria is the largest country in Africa by area.", "Algeria", "largest country")],
    "AND": [("Andorra has two heads of state at once: the Bishop of Urgell and the President of France.", "Co-Princes_of_Andorra", "Urgell")],
    "AGO": [("Luanda, Angola's capital, was founded by the Portuguese in 1576.", "Luanda", "1576")],
    "ATG": [("English Harbour in Antigua is home to Nelson's Dockyard, an 18th-century British naval base.", "English_Harbour", "Nelson")],
    "ARG": [("Aconcagua, in Argentina, is the highest mountain in the Americas at 6,961 m.", "Aconcagua", "Americas"),
            ("The tango was born in the late 1800s along the Río de la Plata, in Buenos Aires and Montevideo.", "Tango", "Montevideo")],
    "ARM": [("Armenia was the first country to make Christianity its state religion, traditionally in 301 AD.", "Christianization_of_Armenia", "301")],
    "AUS": [("The Great Barrier Reef is the world's largest coral reef system.", "Great_Barrier_Reef", "largest [[coral reef]] system"),
            ("Australia is the only country that covers a whole continent's mainland.", "Australia", "continent")],
    "AUT": [("Vienna's Schönbrunn Zoo, opened in 1752, is the oldest zoo still running in the world.", "Tiergarten_Schönbrunn", "1752")],
    "AZE": [("Azerbaijan is called the \"Land of Fire\": at Yanar Dag, a natural gas fire burns on a hillside non-stop.", "Yanar_Dag", "Land of Fire")],
    "BHS": [("The Bahamas is made up of around 700 islands and cays.", "The_Bahamas", "700")],
    "BHR": [("Bahrain, an island country, is linked to Saudi Arabia by the 25 km King Fahd Causeway.", "King_Fahd_Causeway", "25")],
    "BGD": [("The Sundarbans, shared with India, is the largest mangrove forest in the world.", "Sundarbans", "mangrove")],
    "BRB": [("Barbados became a republic in 2021, replacing the British monarch as head of state.", "Barbados", "2021")],
    "BLR": [("Białowieża Forest, shared with Poland, is one of the last parts of the ancient forest that once covered Europe.", "Białowieża_Forest", "primeval")],
    "BEL": [("The Atomium in Brussels, shaped like a giant iron crystal, was built for the 1958 World's Fair.", "Atomium", "1958")],
    "BLZ": [("The Belize Barrier Reef is the second-largest barrier reef system in the world.", "Belize_Barrier_Reef", "second")],
    "BEN": [("The Kingdom of Dahomey, in today's Benin, had a famous all-female army regiment.", "Dahomey_Amazons", "Dahomey")],
    "BTN": [("Bhutan measures its success with \"Gross National Happiness\".", "Gross_National_Happiness", "Bhutan")],
    "BOL": [("Salar de Uyuni in Bolivia is the largest salt flat in the world.", "Salar_de_Uyuni", "largest salt flat")],
    "BIH": [("Mostar's Old Bridge was destroyed in 1993 during the war and rebuilt, reopening in 2004.", "Stari_Most", "2004")],
    "BWA": [("The Okavango Delta is a huge inland delta that floods every year; it's a UNESCO World Heritage Site.", "Okavango_Delta", "UNESCO")],
    "BRA": [("Most of the Amazon, the largest tropical rainforest in the world, is in Brazil.", "Amazon_rainforest", "Brazil")],
    "BRN": [("Kampong Ayer in Brunei's capital is a large village built on stilts over the Brunei River.", "Kampong_Ayer", "stilts")],
    "BGR": [("The Cyrillic alphabet was developed in the First Bulgarian Empire in the 9th and 10th centuries.", "Cyrillic_script", "Bulgarian")],
    "BFA": [("FESPACO, held in Ouagadougou, is Africa's largest film festival.", "FESPACO", "Ouagadougou")],
    "BDI": [("Lake Tanganyika, on Burundi's border, is the second-deepest lake in the world.", "Lake_Tanganyika", "second deepest")],
    "CPV": [("Cape Verde's islands were uninhabited until Portuguese explorers arrived in the 15th century.", "Cape_Verde", "uninhabited")],
    "KHM": [("Angkor Wat is one of the largest religious monuments in the world, and it appears on Cambodia's flag.", "Angkor_Wat", "flag")],
    "CMR": [("Cameroon is often called \"Africa in miniature\" because its landscapes are so varied.", "Cameroon", "Africa in miniature")],
    "CAN": [("Canada has the longest coastline of any country in the world.", "Canada", "longest coastline")],
    "TCD": [("Lake Chad has shrunk dramatically since the 1960s.", "Lake_Chad", "1960")],
    "CHL": [("Chile's Atacama Desert is one of the driest places on Earth.", "Atacama_Desert", "driest"),
            ("Easter Island, famous for its giant moai statues, belongs to Chile.", "Easter_Island", "moai")],
    "CHN": [("Giant pandas live in the wild only in the mountains of central China.", "Giant_panda", "China"),
            ("All the sections of the Great Wall of China, built over many centuries, add up to more than 20,000 km.", "Great_Wall_of_China", "21196")],
    "COL": [("Colombia is the only South American country with coasts on both the Pacific Ocean and the Caribbean Sea.", "Colombia", "Caribbean")],
    "COD": [("The Congo River is the deepest river in the world, more than 220 m deep in places.", "Congo_River", "deepest")],
    "CRI": [("Costa Rica abolished its army in 1948.", "Costa_Rica", "1948")],
    "CIV": [("Ivory Coast is the world's largest producer of cocoa beans, the main ingredient of chocolate.", "Ivory_Coast", "cocoa")],
    "HRV": [("The necktie comes from the cravat, a scarf worn by Croatian soldiers in the 17th century.", "Cravat", "Croat")],
    "CUB": [("The bee hummingbird, the world's smallest bird, lives only in Cuba.", "Bee_hummingbird", "smallest")],
    "CYP": [("Cyprus is the third-largest island in the Mediterranean Sea.", "Cyprus", "third largest")],
    "CZE": [("Czechs drink more beer per person than people in any other country.", "Beer_in_the_Czech_Republic", "highest [[Beer consumption by country|beer consumption per capita]]")],
    "DNK": [("LEGO was founded in Billund, Denmark, in 1932.", "Lego", "Billund"),
            ("Denmark's flag, the Dannebrog, is often said to be the oldest national flag still in use.", "Flag_of_Denmark", "oldest")],
    "DJI": [("Lake Assal in Djibouti, about 155 m below sea level, is the lowest point in Africa.", "Lake_Assal_(Djibouti)", "155")],
    "DMA": [("Dominica's Boiling Lake is the second-largest hot lake in the world.", "Boiling_Lake", "second-largest")],
    "DOM": [("Santo Domingo has the oldest cathedral in the Americas.", "Cathedral_of_Santo_Domingo", "oldest")],
    "ECU": [("The Galápagos Islands, part of Ecuador, inspired Charles Darwin's ideas about evolution.", "Galápagos_Islands", "Darwin"),
            ("Because the Earth bulges at the equator, the top of Ecuador's Chimborazo is the point on Earth farthest from its centre.", "Chimborazo", "farthest")],
    "EGY": [("The Great Pyramid of Giza is the only one of the Seven Wonders of the Ancient World still standing.", "Great_Pyramid_of_Giza", "Seven Wonders")],
    "SLV": [("El Salvador is the smallest country in Central America.", "El_Salvador", "smallest")],
    "GNQ": [("Equatorial Guinea is the only country in Africa where Spanish is an official language.", "Equatorial_Guinea", "Spanish")],
    "ERI": [("Asmara's modernist buildings from the early 1900s became a UNESCO World Heritage Site in 2017.", "Asmara", "2017")],
    "EST": [("Estonia lets its citizens vote online in national elections.", "Electronic_voting_in_Estonia", "Estonia")],
    "SWZ": [("Eswatini is one of the last absolute monarchies in the world.", "Eswatini", "absolute monarch")],
    "ETH": [("Ethiopia has its own calendar, about seven to eight years behind the one most of the world uses.", "Ethiopian_calendar", "eight years"),
            ("Coffee is believed to have first been discovered in Ethiopia.", "History_of_coffee", "Ethiopia")],
    "FJI": [("Fiji is made up of more than 300 islands.", "Fiji", "330")],
    "FIN": [("Finland has about 188,000 lakes.", "Finland", "lakes")],
    "FRA": [("France is the most visited country in the world.", "Tourism_in_France", "most visited"),
            ("The Tour de France bike race was first held in 1903.", "Tour_de_France", "1903")],
    "GAB": [("Most of Gabon is covered by rainforest.", "Gabon", "rainforest")],
    "GMB": [("The Gambia is the smallest country on mainland Africa.", "The_Gambia", "smallest")],
    "GEO": [("Georgia has one of the oldest wine-making traditions in the world, going back about 8,000 years.", "Georgian_wine", "8000")],
    "DEU": [("The custom of decorated Christmas trees began in Germany.", "Christmas_tree", "Germany")],
    "GHA": [("In 1957 Ghana became the first sub-Saharan country in colonial Africa to win its independence.", "Ghana", "1957")],
    "GRC": [("The first modern Olympic Games were held in Athens in 1896.", "1896_Summer_Olympics", "Athens")],
    "GRD": [("Grenada is known as the \"Island of Spice\" because it grows so much nutmeg.", "Grenada", "nutmeg")],
    "GTM": [("Tikal, in Guatemala's rainforest, was one of the largest cities of the ancient Maya.", "Tikal", "Maya")],
    "GIN": [("Guinea has some of the world's largest reserves of bauxite, the ore used to make aluminium.", "Guinea", "bauxite")],
    "GUY": [("Guyana's Kaieteur Falls plunges 226 m in a single drop.", "Kaieteur_Falls", "226")],
    "HTI": [("In 1804 Haiti became the first independent nation in Latin America and the Caribbean.", "Haiti", "1804")],
    "HND": [("Copán, in Honduras, was a major city of the ancient Maya.", "Copán", "Maya")],
    "HUN": [("The Rubik's Cube was invented in 1974 by Hungarian architect Ernő Rubik.", "Rubik's_Cube", "1974")],
    "ISL": [("Iceland's parliament, the Althing, was founded in 930 and is one of the oldest in the world.", "Althing", "930")],
    "IND": [("India became the world's most populous country in 2023, overtaking China.", "Demographics_of_India", "2023"),
            ("Chess is believed to have started in India, as a game called chaturanga.", "Chaturanga", "India")],
    "IDN": [("Indonesia is made up of more than 17,000 islands.", "Indonesia", "17,000"),
            ("Komodo dragons, the world's largest lizards, live in the wild only in Indonesia.", "Komodo_dragon", "Indonesia")],
    "IRN": [("Persepolis was the ceremonial capital of the ancient Persian Achaemenid Empire.", "Persepolis", "Achaemenid")],
    "IRQ": [("Cuneiform, one of the earliest known writing systems, was invented in Mesopotamia, in today's Iraq.", "Cuneiform", "Mesopotamia")],
    "IRL": [("Halloween has its roots in Samhain, a Gaelic festival celebrated in Ireland.", "Samhain", "Halloween")],
    "ISR": [("The shore of the Dead Sea, on the border of Israel and Jordan, is the lowest land on Earth.", "Dead_Sea", "lowest")],
    "ITA": [("Mount Etna, in Sicily, is one of the most active volcanoes in the world.", "Mount_Etna", "active")],
    "JAM": [("Jamaica's Usain Bolt has held the 100 m world record of 9.58 seconds since 2009.", "Usain_Bolt", "9.58")],
    "JPN": [("Japan's Shinkansen bullet train started running in 1964.", "Shinkansen", "1964")],
    "JOR": [("Petra, an ancient city carved into rose-red rock, is Jordan's most famous sight.", "Petra", "rock")],
    "KAZ": [("Kazakhstan is the largest landlocked country in the world.", "Kazakhstan", "landlocked"),
            ("The first satellite, Sputnik 1, was launched from Baikonur in Kazakhstan in 1957.", "Baikonur_Cosmodrome", "Sputnik")],
    "KEN": [("Each year, the Maasai Mara hosts part of the Great Migration of wildebeest and zebras.", "Maasai_Mara", "migration")],
    "KIR": [("Kiribati's islands stretch into all four hemispheres: north, south, east and west.", "Kiribati", "hemispheres")],
    "KWT": [("The Kuwaiti dinar is the highest-valued currency unit in the world.", "Kuwaiti_dinar", "highest")],
    "KGZ": [("Issyk-Kul, high in Kyrgyzstan's mountains, rarely freezes even in winter, because its water is salty.", "Issyk-Kul", "rarely freezes")],
    "LAO": [("Laos is the only landlocked country in Southeast Asia.", "Laos", "landlocked")],
    "LVA": [("Gauja National Park, founded in 1973, is Latvia's oldest national park.", "Gauja_National_Park", "1973")],
    "LBN": [("The Cedars of God, a forest of ancient cedar trees, is a UNESCO World Heritage Site.", "Cedars_of_God", "UNESCO")],
    "LSO": [("Lesotho is completely surrounded by South Africa, and all of its land is more than 1,000 m above sea level.", "Lesotho", "entirely above {{convert|1000")],
    "LBR": [("Liberia was founded by freed African-American slaves and declared independence in 1847.", "Liberia", "1847")],
    "LBY": [("Most of Libya is covered by the Sahara Desert.", "Libya", "Sahara")],
    "LIE": [("Liechtenstein is one of only two doubly landlocked countries; the other is Uzbekistan.", "Landlocked_country", "Uzbekistan")],
    "LTU": [("Lithuania was the first Soviet republic to declare independence, on 11 March 1990.", "Lithuania", "11 March 1990")],
    "LUX": [("Luxembourg is the last grand duchy in the world.", "Luxembourg", "grand duchy"),
            ("In 2020, Luxembourg made all public transport free.", "Luxembourg", "free")],
    "MDG": [("Lemurs live in the wild only on Madagascar.", "Lemur", "Madagascar")],
    "MWI": [("Lake Malawi has more species of fish than any other lake in the world.", "Lake_Malawi", "species")],
    "MYS": [("Kuala Lumpur's Petronas Towers were the tallest buildings in the world from 1998 to 2004.", "Petronas_Towers", "1998")],
    "MDV": [("The Maldives is the lowest-lying country in the world.", "Maldives", "lowest")],
    "MLI": [("The Great Mosque of Djenné in Mali is the largest mud-brick building in the world.", "Great_Mosque_of_Djenné", "mud")],
    "MLT": [("Malta's Megalithic Temples were once thought to be the oldest free-standing structures on Earth, until Göbekli Tepe was found in Turkey.", "Megalithic_Temples_of_Malta", "Göbekli Tepe")],
    "MRT": [("The Richat Structure, or \"Eye of the Sahara\", in Mauritania is a giant ring-shaped landform about 40 km across.", "Richat_Structure", "40")],
    "MUS": [("The dodo, a flightless bird, lived only on Mauritius before it died out in the 1600s.", "Dodo", "Mauritius")],
    "MEX": [("Mexico City is built on the site of Tenochtitlan, the capital of the Aztecs.", "Tenochtitlan", "Mexico City"),
            ("Chocolate drinks were first made in Mesoamerica, which includes today's Mexico.", "History_of_chocolate", "Mesoamerica")],
    "MDA": [("Moldova's Mileștii Mici winery holds the record for the largest wine collection in the world.", "Mileștii_Mici_(winery)", "Guinness")],
    "MCO": [("Monaco is the second-smallest country in the world, after Vatican City.", "Monaco", "second-smallest")],
    "MNG": [("Mongolia is the most sparsely populated sovereign country in the world.", "Mongolia", "sparsely populated")],
    "MNE": [("Montenegro uses the euro, even though it isn't a member of the European Union.", "Montenegro", "euro")],
    "MAR": [("The University of al-Qarawiyyin in Fez, founded in 859, is often described as the oldest existing university.", "University_of_al-Qarawiyyin", "859")],
    "MOZ": [("Mozambique's flag is one of the very few that shows a modern rifle.", "Flag_of_Mozambique", "AK-47")],
    "MMR": [("The remains of more than 2,300 ancient temples and pagodas survive at Bagan, in Myanmar.", "Bagan", "over 2,300 temples")],
    "NAM": [("The Namib is considered the oldest desert in the world.", "Namib", "oldest")],
    "NRU": [("Nauru is the third-smallest country in the world, after Vatican City and Monaco.", "Nauru", "third-smallest")],
    "NPL": [("Mount Everest, the highest mountain on Earth at 8,849 m, sits on Nepal's border with China.", "Mount_Everest", "8848.86"),
            ("Nepal's flag is the only national flag that isn't a rectangle.", "Flag_of_Nepal", "non-rectangular")],
    "NLD": [("About a quarter of the Netherlands lies below sea level.", "Netherlands", "below sea level")],
    "NZL": [("In 1893 New Zealand became the first self-governing country to give women the vote.", "Women's_suffrage_in_New_Zealand", "1893")],
    "NIC": [("Lake Nicaragua, the largest lake in Central America, is home to bull sharks.", "Lake_Nicaragua", "shark")],
    "NGA": [("Nigeria is the most populous country in Africa.", "Nigeria", "most populous")],
    "PRK": [("Mount Paektu, on North Korea's border with China, is an active volcano.", "Paektu_Mountain", "volcano")],
    "MKD": [("Lake Ohrid, shared with Albania, is one of the oldest lakes in Europe.", "Lake_Ohrid", "oldest")],
    "NOR": [("Norway's Geirangerfjord and Nærøyfjord are UNESCO World Heritage Sites.", "Geirangerfjord", "UNESCO"),
            ("The Nobel Peace Prize is awarded in Oslo; the other Nobel Prizes are awarded in Stockholm.", "Nobel_Peace_Prize", "Oslo")],
    "PAK": [("K2, the world's second-highest mountain at 8,611 m, is on Pakistan's border with China.", "K2", "8611")],
    "PLW": [("In 2009 Palau created the world's first shark sanctuary.", "Palau", "shark sanctuary")],
    "PAN": [("The Panama Canal, which links the Atlantic and Pacific Oceans, opened in 1914.", "Panama_Canal", "1914")],
    "PNG": [("More than 800 languages are spoken in Papua New Guinea, more than in any other country.", "Languages_of_Papua_New_Guinea", "840")],
    "PRY": [("Paraguay has two official languages, Spanish and Guarani, and most people speak Guarani.", "Guarani_language", "Paraguay")],
    "PER": [("Machu Picchu is a 15th-century Inca citadel high in Peru's Andes mountains.", "Machu_Picchu", "15th-century"),
            ("Lake Titicaca, shared with Bolivia, is often called the highest navigable lake in the world.", "Lake_Titicaca", "navigable")],
    "PHL": [("The Philippines is made up of more than 7,000 islands.", "Philippines", "7,641")],
    "POL": [("Marie Curie, the first woman to win a Nobel Prize, was born in Warsaw.", "Marie_Curie", "Warsaw")],
    "PRT": [("Lisbon's Bertrand bookshop, opened in 1732, is the oldest bookshop still operating in the world.", "Livraria_Bertrand", "1732")],
    "QAT": [("Qatar hosted the 2022 FIFA World Cup, the first held in the Arab world.", "2022_FIFA_World_Cup", "Arab world")],
    "ROU": [("Bucharest's Palace of the Parliament is one of the heaviest buildings in the world.", "Palace_of_the_Parliament", "heaviest")],
    "RUS": [("Lake Baikal, in Siberia, is the deepest and oldest lake in the world.", "Lake_Baikal", "deepest"),
            ("Russia stretches across eleven time zones.", "Time_in_Russia", "eleven")],
    "RWA": [("Rwanda has one of the highest shares of women in parliament of any country.", "Rwanda", "women")],
    "LCA": [("Saint Lucia's Pitons, two steep volcanic peaks, are a UNESCO World Heritage Site.", "Pitons_(Saint_Lucia)", "UNESCO")],
    "WSM": [("In 2011 Samoa moved to the other side of the International Date Line and skipped 30 December.", "Samoa", "30 December")],
    "SMR": [("San Marino is often called the oldest surviving republic in the world, traditionally founded in 301 AD.", "San_Marino", "301")],
    "SAU": [("The Rub' al Khali, or \"Empty Quarter\", is the largest continuous sand desert in the world.", "Rub'_al_Khali", "Empty Quarter")],
    "SEN": [("Senegal's Lake Retba is famous for its pink water.", "Lake_Retba", "pink")],
    "SRB": [("The Nikola Tesla Museum in Belgrade holds more than 160,000 of the inventor's documents, and is also his final resting place.", "Nikola_Tesla_Museum", "final resting place")],
    "SYC": [("The coco de mer palm, found in the wild only in the Seychelles, has the largest seed of any plant.", "Lodoicea", "largest")],
    "SGP": [("Singapore is one of only three city-states in the world, with Monaco and Vatican City.", "City-state", "Singapore")],
    "SVK": [("Spiš Castle is one of the largest castle sites in Central Europe.", "Spiš_Castle", "largest")],
    "SVN": [("More than half of Slovenia is covered by forest.", "Slovenia", "forest")],
    "SOM": [("Somalia has the longest coastline on Africa's mainland.", "Somalia", "longest coastline")],
    "ZAF": [("In 1994 Nelson Mandela became South Africa's first democratically elected president.", "Nelson_Mandela", "1994")],
    "KOR": [("Hangul, the Korean alphabet, was created in the 1400s under King Sejong the Great.", "Hangul", "Sejong")],
    "SSD": [("South Sudan, independent since 2011, is the world's newest country.", "South_Sudan", "2011")],
    "ESP": [("At La Tomatina, in the Spanish town of Buñol, thousands of people throw tomatoes at each other.", "La_Tomatina", "Buñol"),
            ("Barcelona's Sagrada Família basilica has been under construction since 1882.", "Sagrada_Família", "1882")],
    "LKA": [("Sri Lanka is one of the world's biggest exporters of tea, known as Ceylon tea.", "Ceylon_tea", "Sri Lanka")],
    "SDN": [("Sudan has more ancient pyramids than Egypt.", "Nubian_pyramids", "Egypt")],
    "SUR": [("More than 90% of Suriname is covered by forest, a higher share than any other country.", "Suriname", "forest")],
    "SWE": [("The Nobel Prizes were set up by the will of Swedish inventor Alfred Nobel.", "Alfred_Nobel", "will")],
    "CHE": [("CERN, near Geneva, is home to the world's largest particle accelerator, the Large Hadron Collider.", "Large_Hadron_Collider", "Geneva")],
    "SYR": [("Damascus is often said to be one of the oldest continuously inhabited cities in the world.", "Damascus", "continuously inhabited")],
    "TJK": [("More than 90% of Tajikistan is mountains.", "Tajikistan", "mountain")],
    "TZA": [("Mount Kilimanjaro, at 5,895 m, is the highest mountain in Africa.", "Mount_Kilimanjaro", "5,895")],
    "THA": [("Thailand is the only country in Southeast Asia that was never colonised by a European power.", "Thailand", "colonisation")],
    "TLS": [("Timor-Leste, independent since 2002, was the first new sovereign state of the 21st century.", "East_Timor", "21st century")],
    "TON": [("Tonga was never fully colonised: it was a British protected state from 1900 to 1970 but kept its own king.", "Tonga", "1970")],
    "TTO": [("The steelpan drum was invented in Trinidad and Tobago in the 20th century.", "Steelpan", "Trinidad")],
    "TUN": [("Carthage, near today's Tunis, was the centre of a powerful ancient empire.", "Carthage", "Tunis")],
    "TUR": [("Istanbul is a city on two continents, Europe and Asia.", "Istanbul", "Asia")],
    "TUV": [("Tuvalu earns money from its internet address ending, .tv, popular with TV and video websites.", ".tv", "Tuvalu")],
    "UGA": [("Lake Victoria, shared by Uganda, Kenya and Tanzania, is the largest lake in Africa.", "Lake_Victoria", "largest")],
    "UKR": [("The Antonov An-225 Mriya, the largest plane ever built, was destroyed near Kyiv in 2022.", "Antonov_An-225_Mriya", "2022")],
    "ARE": [("The Burj Khalifa in Dubai, at 828 m, is the tallest building in the world.", "Burj_Khalifa", "828")],
    "GBR": [("The world's first underground railway, the Metropolitan Railway, opened in London in 1863.", "Metropolitan_Railway", "1863"),
            ("\"Big Ben\" is the nickname of the great bell inside the Elizabeth Tower in London.", "Big_Ben", "Elizabeth Tower")],
    "USA": [("Yellowstone, set up in 1872, is often called the world's first national park.", "Yellowstone_National_Park", "1872"),
            ("The United States bought Alaska from Russia in 1867.", "Alaska_Purchase", "1867")],
    "URY": [("Uruguay hosted and won the very first FIFA World Cup, in 1930.", "1930_FIFA_World_Cup", "Uruguay")],
    "UZB": [("Samarkand was one of the great cities of the Silk Road.", "Samarkand", "Silk Road")],
    "VUT": [("Land diving on Pentecost Island in Vanuatu is seen as an ancestor of bungee jumping.", "Land_diving", "bungee")],
    "VAT": [("Vatican City is the smallest country in the world, at about 0.49 km².", "Vatican_City", "0.49")],
    "VEN": [("Angel Falls in Venezuela is the highest uninterrupted waterfall in the world, at 979 m.", "Angel_Falls", "979")],
    "VNM": [("Hạ Long Bay has around 1,600 limestone islands and islets.", "Hạ_Long_Bay", "1,600")],
    "YEM": [("Shibam's mud-brick tower houses have earned it the nickname \"Manhattan of the desert\".", "Shibam", "Manhattan of the desert")],
    "ZMB": [("Victoria Falls, on Zambia's border with Zimbabwe, is one of the largest waterfalls in the world.", "Victoria_Falls", "largest")],
    "ZWE": [("Great Zimbabwe, a medieval stone city, gave the country its name.", "Great_Zimbabwe", "name")],
    "GRL": [("Greenland is the world's largest island.", "Greenland", "largest island")],
}


def source_url(article):
    return W + urllib.parse.quote(article)


def fetch_article(article):
    """The article's text (following one redirect). Waits politely and retries if asked to slow down."""
    import time
    url = "https://en.wikipedia.org/w/index.php?title=" + urllib.parse.quote(article) + "&action=raw"
    for attempt in range(5):
        time.sleep(0.5)  # be polite to Wikipedia: one request at a time, with a pause
        try:
            request = urllib.request.Request(url, headers={"User-Agent": "globe-and-mind-fact-checker"})
            text = urllib.request.urlopen(request, timeout=30).read().decode("utf-8")
            if text.lower().startswith("#redirect"):
                return fetch_article(text.split("[[", 1)[1].split("]]", 1)[0])
            return text
        except urllib.error.HTTPError as error:
            if error.code != 429:
                raise
            time.sleep(5 * (attempt + 1))  # "too many requests": wait longer and try again
    raise RuntimeError("Wikipedia kept saying 'too many requests'")


def check_all():
    """Download every source article and confirm it mentions the check word."""
    problems = []
    for code, facts in FACTS.items():
        for fact, article, check in facts:
            try:
                text = fetch_article(article)
                if check.lower() not in text.lower():
                    problems.append(code + ": '" + check + "' not found in " + article)
            except Exception as error:
                problems.append(code + ": " + article + " → " + str(error))
    return problems


if "--check" in sys.argv:
    problems = check_all()
    print("checked", sum(len(f) for f in FACTS.values()), "facts:", "all OK" if not problems else "")
    for problem in problems:
        print("  PROBLEM", problem)
    sys.exit(1 if problems else 0)

with open("data/facts.js", "w", encoding="utf-8") as out:
    out.write("// \"Did you know?\" facts for the fact cards. Made by tools/make-facts.py. Don't edit by hand.\n")
    out.write("// Each fact has a source link. Countries without facts just show the quick facts.\n")
    out.write("const FUN_FACTS = {\n")
    out.write(",\n".join(
        "  " + json.dumps(code) + ": " + json.dumps([{"text": f, "source": source_url(a)} for f, a, c in facts], ensure_ascii=False)
        for code, facts in sorted(FACTS.items())))
    out.write("\n};\n")
print("Wrote facts for", len(FACTS), "places to data/facts.js")
