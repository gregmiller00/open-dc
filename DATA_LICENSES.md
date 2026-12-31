# Data licences

The MIT licence in [LICENSE](LICENSE) covers the code. It does not cover the data. This page lists what the data is made from and the terms each source states. "Read" means we read the source's own statement on 27 December 2026. Anything we could not confirm says so. This is a good-faith summary, not legal advice.

## Sources

| Source | Used for | Terms | Status |
|---|---|---|---|
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | traffic and walking network, Metro tracks, shops and places, land use, bike lanes, building names, surroundings, the wide area and Metro lines on the full map | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Credit "© OpenStreetMap contributors"; data built on it stays under the ODbL | Read |
| [DC Open Data](https://opendata.dc.gov) map layers: footprints, roads, sidewalks, trees, lamps, signals, signs, addresses, bus lines and stops, bike lanes, building records, licences and others | most of the city | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit the DC Office of the Chief Technology Officer (OCTO) and say that you changed it | Read on the catalogue entries for footprints, Metro lines, stations and entrances. The entries of the other layers were not checked one by one |
| [DC aerial photo 2025](https://opendata.dc.gov) | paving, lawns, roof and tree colours, positions. The photo itself is not included; colours sampled from it are | CC BY 4.0 | Read on the catalogue entry |
| DC laser survey 2024 (surface and terrain models) | heights, terrain, trees | Probably CC BY 4.0. Related 2024 catalogue entries say CC BY 4.0 (3D buildings) and CC0 (topography) | **Unconfirmed**: no licence found on the image service we used |
| DC "Buildings (Detailed Roof)", made by CyberCity 3D | roof shapes | Probably CC BY 4.0, as a DC Open Data layer | **Unconfirmed** |
| [DC Boundary](https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/Administrative_Other_Boundaries_WebMercator/MapServer/10), a DC Open Data layer | DC's border on the full map, simplified | [CC BY 4.0](https://www.arcgis.com/home/item.html?id=7241f6d500b44288ad983f0942b39663). Credit as for DC Open Data | Read on the catalogue entry on 29 December 2026 |
| [US Census Bureau TIGERweb](https://tigerweb.geo.census.gov) | towns and counties, to name places on the full map | Works of the US government are generally in the public domain | **Unconfirmed** for this layer |
| [Overture Maps](https://docs.overturemaps.org/attribution/) transportation and base themes, release 2026-12-16.0 | streets, paths, crossings and street furniture on the ground added in the north (Howard University), where OpenStreetMap was read through Overture | OpenStreetMap data, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/): © OpenStreetMap contributors, Overture Maps Foundation | Read |
| [Overture Maps](https://docs.overturemaps.org/attribution/) places | shop names, together with OpenStreetMap and DC records | By original source, see below | Read |
| [WMATA](https://developer.wmata.com/license) rail and bus schedules | trains, buses, arrival boards | WMATA Transit Data Terms of Use, see below | Read. Whether they allow this use is **unconfirmed** |
| [Capital Bikeshare](https://capitalbikeshare.com/data-license-agreement) station feed | station names, sizes, positions | Capital Bikeshare Data License Agreement, see below | Read |
| [Roam Here](https://github.com/ivo/roamhere) directory | names, places, summaries, positions and links of other walkable places, in `public/data/roam.json` | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) for the directory. Its boundaries from OpenStreetMap (ODbL) are not copied. The linked games keep their own terms | Read in the repository on 30 December 2026, the day of the copy |
| [USGS 3D Elevation Program](https://registry.opendata.aws/usgs-lidar/), lidar project VA_NorthernVA_1_B22, from the public AWS copy | heights, terrain, trees, decks and buildings of the Virginia bank down to National Airport | Public domain, as a work of the US government | Stated by the USGS for 3DEP products |
| DC aerial photos 2025 and 2009, where they reach over the river (DC image service) | paving, lawns, runway paint, roof and tree colours on the Virginia bank. Colours and outlines only, no photo | CC BY 4.0 for 2025, as above | **Unconfirmed** for 2009: no licence found on the image service |
| Overture Maps transportation, buildings and base themes, release 2026-12-16.0, for the Virginia bank | roads, trail, runways, taxiways, footprints, names, water | OpenStreetMap data, ODbL 1.0: © OpenStreetMap contributors, Overture Maps Foundation | Read |
| US Bureau of Transportation Statistics, [Reporting Carrier On-Time Performance](https://transtats.bts.gov), October 2026 | the planes at National Airport on Wednesday 7 October 2026, in `public/data/flights.json` | Public domain, as a work of the US government | No separate licence text found on the download page |
| US Bureau of Transportation Statistics, [Form 41, Schedule B-43](https://transtats.bts.gov) aircraft inventory, 2023 to 2025 | aircraft type by tail number | Public domain, as a work of the US government | As above |
| [NOAA GHCN-Daily](https://registry.opendata.aws/noaa-ghcn/), station at National Airport | the wind of that day, from which the runway in use is inferred | Public domain, as a work of the US government | Stated by NOAA |
| [Open Cars](https://github.com/qfennessy/open-cars) | the bodies of seven vehicles (city car, older sedan, wagon, coupe, open two-seater, minivan, older pickup) in `public/data/cars.bin`, made lighter by `pipeline/cars.mjs`. Generic designs: no maker's name, badge or copy of a real model | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Read in the repository on 31 December 2026 |
| [d3-celestial](https://github.com/ofrohn/d3-celestial) star list | the brightest stars in the night sky, in `src/core/stars.json` | [BSD 3-Clause](https://github.com/ofrohn/d3-celestial/blob/master/LICENSE), notice in THIRD_PARTY_NOTICES.txt. The project gives XHIP, an extended Hipparcos compilation (Anderson and Francis, 2012), as its source for stars | Licence read in the npm package 0.7.35 on 31 December 2026 |
| [DC Open Data](https://opendata.dc.gov) heritage trail layers: [signs and lines](https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/Cultural_and_Society_WebMercator/MapServer), and the [bus shelter layer](https://maps2.dcgis.dc.gov/dcgis/rest/services/DDOT/Planning/MapServer/1), which lists the same signs | where the heritage trail signs stand, their numbers and the trail lines, in `public/data/trails.json` | CC BY 4.0, as DC Open Data | **Unconfirmed** for the bus shelter layer |
| [Historical Marker Database](https://www.hmdb.org) | names of heritage trail signs, and which ones are reported missing or removed. No text or photo is copied | Facts only; its own terms cover its pages | Read only through search results |
| Wikipedia | the short facts on heritage trail cards, in our own words, each naming its article | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) for the articles | Read only through search results |
| CIA World Factbook, in the public archive [factbook.json](https://github.com/factbook/factbook.json) | second source for the embassy addresses in `pipeline/embassies.json` | Works of the US government are generally in the public domain | **Unconfirmed**: the CIA's own site was out of reach when we looked, on 31 December 2026 |
| [Noto Kufi Arabic and Noto Naskh Arabic](https://github.com/notofonts/arabic) | outlines of the words on the flags of Iraq and Saudi Arabia, in `src/ui/flagtext.js` | [SIL OFL 1.1](https://openfontlicense.org). Drawings made with a font are not under its licence. No font file is included | Licence read in the font packages on 31 December 2026 |
| National Park Service trails | checking bike and walking trails | Works of the US government are generally in the public domain | **Unconfirmed** for this layer |

Photographs from Wikimedia Commons, Panoramax and similar sites were looked at to see what buildings look like. None is included, and no texture is made from one.

The list of embassies starts from the embassy place names in DC Open Data (address records). We checked each against the World Factbook, Overture Maps places or both, and took years and architects from DC's historic building permits. The status and date of each check, and the source for each flag that flies outside, are in `pipeline/embassies.json`. The flags in `src/ui/flags.js` are our own drawings. Small emblems are simplified, and most lettering is left out.

For the United States Institute of Peace, we adapted the 2025 aerial and 2024 survey heights. We checked the façades, lettering and forecourt against [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:United_States_Institute_of_Peace_Headquarters). The emblem is a simplified drawing. No photos or logo files are included.

For Anderson House, we adapted DC OCTO footprint 5445, the detailed roof shapes, the 2025 aerial and 2024 survey heights. We checked the façades, court and garden front against [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Larz_Anderson_House_-_Society_of_the_Cincinnati_%2853822777583%29.jpg) and the [Historic American Buildings Survey](https://www.loc.gov/pictures/item/dc0009/) photos hosted there. No photos are included.

For the Phillips Collection and the Embassy of India chancery, we adapted DC OCTO footprints 4690, 17948 and 23900, the detailed roof shapes, the 2025 aerial and 2024 survey heights. We checked the museum’s fronts against [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Phillips_Collection_2026a.jpg) and the [Historic American Buildings Survey](https://commons.wikimedia.org/wiki/File:EAST_FRONT_AND_SOUTH_SIDE_-_Duncan_Phillips_House,_1600-1614_Twenty-first_Street_Northwest,_Washington,_District_of_Columbia,_DC_HABS_DC,WASH,506-1.tif) photo hosted there, its courtyard against [another photo there](https://commons.wikimedia.org/wiki/File:Phillips_Collection_2026e.jpg), and the chancery’s against [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Embassy_of_India_in_Washington,_D.C.jpg). No photos are included.

For the Mahatma Gandhi Memorial, we adapted DC OCTO footprint 25963 and the 2025 aerial. We checked the statue, boulder and court against [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Statue_of_Mahatma_Gandhi_(Washington,_D.C.)) and took its height and materials from the [National Park Service](https://www.nps.gov/places/000/mohandas-karamchand-gandhi-memorial.htm). The [Historical Marker Database](https://www.hmdb.org/m.asp?m=39923) gave us the inscriptions and the look of the tablets. The figure is a simplified sculpture. No photos are included.

For One Franklin Square, we adapted DC OCTO footprint 2656, the 2025 aerial and 2024 survey heights. We checked the façade against [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:One_Franklin_Square) and the entrance against [The Washington Post’s exterior photo](https://www.washingtonpost.com/pr/2025/03/06/posts-investigations-team-announces-expansion/), [door detail](https://www.washingtonpost.com/opinions/2024/11/01/washington-post-digital-subscribers-endorsement/) and [west tower description](https://www.washingtonpost.com/news/digger/wp/2015/09/04/inside-the-wild-ride-that-landed-the-washington-post-on-k-street/). The lettering uses system fonts. No photos or logo files are distributed.

For the Dumbarton Bridge, we adapted the curve and heights of the Q Street deck already in the city (DC OCTO and OpenStreetMap) and the 2024 survey heights. We measured the arches, piers and parapet on the drawings and photographs of the [Historic American Engineering Record](https://www.loc.gov/pictures/item/dc0775/) and checked the parapet, pedestals and buffalo against [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Dumbarton_Bridge_(Washington,_D.C.)). No photos or drawings are included.

For the Glover Bridge, we took the straight road line from the DC OCTO and OpenStreetMap plan and the 2024 survey heights at both ends. We measured the arch, vault, walls and railing on the drawings and photographs of the [Historic American Engineering Record, DC-22](https://www.loc.gov/pictures/item/dc0759/) and checked them against photographs on Wikimedia Commons. No photos or drawings are included.

For Ronald Reagan Washington National Airport, we adapted Overture/OpenStreetMap footprints and runways, the USGS lidar and the 2025 and 2009 aerials. We looked at these Wikimedia Commons photos and copied none: Washington National Airport 2025a, 2025b, 2025d and 2025e, and access road 2026 (CC BY-SA 4.0); 2015-12-08 13 13 00 Main terminal (CC BY-SA 4.0); Reagan airport terminal in 2022 (CC BY 4.0); entrance and control tower (CC BY 2.0); Reagan DCA Airport Interior (CC BY 2.0); American Flag at DCA Airport (CC BY 2.0); Main Hall S Security Checkpoint (CC BY 4.0, general look of the hall only); Reagan terminal A entrance 2013 (CC BY 4.0); DCA Terminal A walkway (CC BY 2.0); National Airport Metro (CC BY-SA 3.0); National Airport Mezzanine and station panoramic (CC BY-SA 4.0).

**The planes** are not a full record of the day. The file covers the US airlines that report to the Bureau, with the regional partners it lists. Foreign airlines, private and military flights are missing, and so are the two diverted flights. Take-off and landing times are the reported wheels-off and wheels-on times, to the minute; within the minute we spread them. 21 flights have an aircraft of unknown type and get a plain shape. The runway is not in the file: we use runway 19 because the day's strongest wind came from 190 to 210 degrees. Airline colours are one body and one tail colour, without logos.

### Overture Maps places, by source

- Data from Meta, Microsoft, PinMeTo, RenderSEO, DAC, BrightQuery, Birdeye, Uberall and OpenTravel Alliance: [CDLA Permissive 2.0](https://cdla.dev/permissive-2-0/).
- Data from Foursquare. Copyright 2024 Foursquare Labs, Inc. All rights reserved. [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0). Foursquare data was transformed to the Overture schema. We then merged and changed it.
- Data from AllThePlaces: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

Overture Maps Foundation, overturemaps.org, accessed December 2026.

### WMATA

The terms give a limited licence, which WMATA can withdraw, to use and redistribute transit data inside an application. They forbid passing the data on to others separately, suggesting any link with WMATA, claiming that the copy is better than the source, and using WMATA's marks without a separate written licence. The data comes as is, without warranty. For Open DC this means:

- The schedules here are a dated copy for the game. For a real trip use [wmata.com](https://www.wmata.com). To build something else, get the data from WMATA under its terms, not from this repository.
- Rail times and bus times were read from the public schedule pages on wmata.com. The bus times were then checked against, and may later be replaced by, WMATA's downloadable bus schedule (GTFS, version B_2612). Whether the developer terms or other site terms apply to those pages is **unconfirmed**.

### Capital Bikeshare

The agreement allows use, change and distribution of the data inside a product. It forbids offering it as a stand-alone dataset, suggesting endorsement, and using the name or logo without written permission. Do not extract `public/data/cabi.json` and publish it on its own.

## What share-alike means for the files here

The ODbL says that a database built from OpenStreetMap data, if you publish it, must be under the ODbL too. We treat these files as such databases and offer them under the ODbL 1.0, © OpenStreetMap contributors, as far as our rights go:

- `public/data/`: `roads.bin`, `peds.bin`, `metro.json`, `metro.bin`, `metro_entrances.json`, `buses.json`, `buses.bin`, `bikeway.bin`, `pois.json`, `places.json`, `streets.json`, `bldsigns.json`, `brands.json`, `bldrec.bin`, `waterdepth.bin`, and the taxiway lines in `flights.json`
- the folders `public/data/ground`, `groundfar`, `bld`, `bldfar`, `bldseg`, `props`, `signs`, `trees`, `nav`, `parks` and `public/ui` (with `wide.bin`, `built.json` and `metromap.json`)
- the survey `parks/*.json`: measured on DC's aerial photographs, partly from OpenStreetMap
- `pipeline/parks_data.json`: fences, walls, gates, sports grounds and land use from OpenStreetMap by way of [Overture Maps](https://docs.overturemaps.org/attribution/) `infrastructure` and `land_use` (ODbL 1.0), with courts, pools, parks and schools from DC Open Data (CC BY 4.0)
- `pipeline/bike_facts.json` and the other data files in `pipeline/` and `facades/` that come from OpenStreetMap

This list is deliberately wide. Some of these files hold little or no OpenStreetMap data. The CC BY credit to DC Open Data, and the WMATA, Bikeshare and Overture terms above, still apply to their parts of the same files.

If you use these files:

- **You show the game, a picture or a video of it.** That is a "produced work". Show the credit "© OpenStreetMap contributors" and "DC Open Data (CC BY 4.0)". The picture itself does not have to be under the ODbL.
- **You change the data and publish it, or something that runs on it.** Offer your changed data under the ODbL and keep the credits.
- **You use only the code with other data.** The ODbL does not apply.

Landmark meshes in `public/data/landmarks` and their source in `landmarks/` are our own models, under the MIT licence. Many follow DC Open Data footprints and heights, so keep that credit. Surface textures in `public/data/tex` and people in `people.bin` are generated by our code, also under the MIT licence.

## Names and marks

The texts and pictures on the real Neighborhood Heritage Trail signs belong to the trail organisation (Events DC, formerly Cultural Tourism DC) and its picture sources. They are not in this repository: the boards in the city show our own plain design with the trail's name, the number and the sign's name.

Names, signs and emblems of transit agencies, shops, museums and public bodies appear in the model because they stand in the street. They belong to their owners. No licence in this repository covers them, and none of the owners has approved this project.
