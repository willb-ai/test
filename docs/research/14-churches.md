# 14. Churches: what stood when, and how we build it

Scope: Spanish sacred space for the whole game. Code: `game/js/world/churches.js` (+ `churches_nave.js`, `churches_sites.js`, `churches_parts.js`, `churches_kit.js`). Rule from DIRECTION: what existed by 1541 was simple; the grand forms appear only in title, interlude, codex and menu imagery, or are flagged as later on the Chronicle page. Confidence is marked: [S] sourced, [T] general scholarly tradition remembered without a page reference, [I] our invention or reconstruction.

## Timeline the levels must respect

| Date | What actually stood | Game use |
|---|---|---|
| 15-16 Nov 1532, Cajamarca | No church. The Spaniards were lodged in the kallankas round the plaza; the chroniclers say the night was spent in watch and prayer and that Valverde and the clergy went among the men. No source describes an altar. [T] | `fieldChapel1532()` is an invented but plausible field altar (sail, lances, a sea chest, a portable altar stone). Chronicle page must say "invented". |
| 1533-34, Cusco | Mass first said in requisitioned Inca halls (the Suntur Wasi / Qasana area on the plaza became the first cathedral site). The Coricancha went to Juan Pizarro in the division of the city and he left it to the Dominicans; the friars were on the site from the mid-1530s (Fray Juan de Olias is named as first prior; one tradition has him arrive 1538 with twelve friars). [S, dates disputed] | `santoDomingoOnCoricancha()`: a modest whitewashed adobe and rubble church on the Inca walls. |
| 18 Jan 1535, Lima | Pizarro founds the city and marks the church lot on the Plaza Mayor, laying the first stone and timber himself. [S] | |
| 1538 - 11 Mar 1540 | First church of Lima, dedicated to Nuestra Senora de la Asuncion, finished (1538) and inaugurated by Pizarro (11 March 1540): adobe, "small and rustic". [S] The roof is not described for this date; a 1602 royal letter still calls Lima's church an old straw-covered shed, and coastal practice was poles, cane mats and mud because it never rains. [S for 1602, I for our roof] | `limaFirstChurch1541()`. |
| 14 May 1541 | Paul III raises it to a cathedral (bull date varies in the literature between 1541 and 1543). [S] | Chronicle note. |
| 26 Jun 1541 | Pizarro killed in his house across the plaza; buried in haste that night in or behind the church. [T] | anchor `grave`. |
| 1570-1606 | Andahuaylillas built on a huaca platform; nave and front complete by 1606. [S] | `andeanNave()` - LATER than the game: only for title, interlude, codex, menu, or an epilogue. |
| c. 1618-26 | Andahuaylillas painted under its priest Juan Perez Bocanegra (author of the 1631 Quechua ritual with the hymn Hanacpachap cussicuinin); one mural signed by Luis de Riano is dated 1626. [S] | |
| 1650 | Earthquake wrecks Cusco, including the first Santo Domingo; the present convent is after 1680. [S] | Ours is the pre-1650 one. |
| 1802 | Tadeo Escalante paints Huaro (death, hell, the tree of life). [T] | reference for the tone of the "two roads" wall. |
| 1950 | Earthquake throws down much of Santo Domingo and exposes the Inca halls and the curved wall. [S] | |

## San Pedro Apostol de Andahuaylillas (the model for `andeanNave`)

- Plan: one long, narrow, dark nave; a triumphal arch; a slightly raised presbytery behind it; baptistery and side chapels opening off the gospel side; choir loft over the west door; a short tower beside the front. Adobe walls about 2 m thick on a stone footing, brick arch and portal. [S/T] We found no published survey dimensions online; ours are set by proportion from photographs: nave 8.6 m wide inside, 6.5 m to the wall plate, 34 m long plus an 8.6 m presbytery, walls 1.7 m. [I]
- Front: whitewashed, a stone-and-brick Renaissance portal, and above it a balcony within a tall arch (a balcony "open chapel" from which Mass could be said to the atrium), all painted and sheltered by the far-projecting gable of the roof. Stone crosses in the atrium. [S/T]
- Ceiling: Mudejar carpentry. Over the nave a par-y-nudillo roof whose boards are painted with flowers and fruit between the rafters, on paired tie beams with carved corbels; over the presbytery the richest part, gilded lacework with pendants. [S/T]
- Walls painted floor to beam "like hanging textiles": a dado imitating cloth, a field of flowers, fruit, birds and angels, a frieze under the wall plate. Colour: carmine, ochre, a blue-green, lime white. [S]
- West wall: the Way to Heaven and the Way to Hell either side of the door (Riano, c. 1626): the broad flowered road to a banquet and the mouth of hell, the narrow road of thorns to the heavenly Jerusalem. [S] Ours is a fresh composition in that manner (`tools/church/paint.html`), not a copy.
- Baptistery door: a painted portal whose inscription gives the baptismal formula in Latin, Spanish, Quechua, Aymara and Puquina. [S] We paint the portal; the text is left for the codex.
- Furniture: gilded cedar retablo with mirrors set in the gold (they multiply candle flames), silver altar frontal and tabernacle, large canvases in heavy gilt frames high on the walls (a cycle of Saint Peter), two of the oldest organs in the Americas facing each other on the loft, pulpit. [S/T]
- San Juan Bautista de Huaro and the chapel of Canincunca nearby share the plan; Huaro's walls are the most vivid. [T]

## The first church of Lima, 1535-1541

Small single nave of adobe on the east side of the Plaza Mayor, whitewashed; we give it 7.2 m inside width, 22 m length, 5.2 m walls, a low pole-cane-and-mud roof, two steps to the sanctuary, a small gilt altarpiece "brought from Spain" against crimson velvet, plank benches for the cabildo, a two-bell gable on the front and a timber cross on the plaza. [I within S constraints] Nothing grander is justified before 1541.

## Santo Domingo on the Coricancha

The curved wall at the west end is the most famous piece of Inca masonry in Cusco: dark andesite ashlar, about 6 m high, inward batter, sweeping through more than a quarter circle, with terraces below it that had held the "garden of gold". The Dominican church stands directly on it; its apse follows the curve. [S] Today's church is baroque (after 1650/1680). For the 1530s-40s we show lime-washed rubble and adobe set back on the Inca coping, small slit windows, a tiled roof (thatch is as likely at first), a stump of belfry, lime fallen away at the seam, a row of trapezoid niches surviving in the flank. [I]

## Extremadura (memory, title, interludes)

Trujillo: Santa Maria la Mayor (13th-c. Romanesque tower, the "Torre Julia", late Gothic three-aisled body of the 15th-16th c., retablo by Fernando Gallego c. 1480-90) and San Martin on the plaza (rebuilt 14th-16th c.), both of golden-grey granite with storks nesting on every tower. Guadalupe: the Mudejar cloister (1389-1405) with its brick horseshoe arches and central templete. [T] `extremaduraChurch()` is a generic Trujillo parish: blunt square tower with a stork's nest, buttressed nave with pointed windows, a west door of four orders under a rose.

## Vocabulary and how each is rendered

- Estofado and dressed images: every statue is a photograph of a real Spanish or Andean polychrome sculpture (The Met, CC0) turned into a displaced relief with its own normal map and a gold mask, so gilding and painted brocade answer the candles. The Dolorosa on her litter is an imagen de vestir: carved bust above a stiff bell of real 16th-c. velvet.
- Light: a nave is lit by bounce. Interior surfaces ignore the sky and use a room light (windows as area lights, the sun patch on the floor, eight candle clusters, reflections traced against the room box). Beams are integrated through dusty air per pixel.
- Colour: carmine, ochre and blue-green in the dark, with the retablo as the one blaze; white lime and red tile outside; crimson velvet in Lima.

## Sources

- Smarthistory, "The Church of San Pedro Apostol de Andahuaylillas" and "Luis de Riano and Indigenous collaborators, The Paths to Heaven and Hell": https://smarthistory.org/the-church-of-san-pedro-apostol-de-andahuaylillas
- World Monuments Fund, San Pedro Apostol de Andahuaylillas: https://www.wmf.org/node/13871
- Smithsonian Magazine, "The Sistine Chapel of the Andes": https://www.smithsonianmag.com/travel/the-sistine-chapel-of-the-andes-18514649/
- Ananda Cohen Suarez, "Painting Andean Liminalities at the Church of Andahuaylillas", RACAR 38.2 (2013): https://www.erudit.org/fr/revue/racar/2013/v38/n2/1020793ar.pdf
- Lima Cathedral (first church 1535-1540, bull of 1541, the 1602 letter): https://en.wikipedia.org/wiki/Lima_Cathedral
- Convent of Santo Domingo, Cusco, and Coricancha: https://en.wikipedia.org/wiki/Convent_of_Santo_Domingo,_Cusco , https://en.wikipedia.org/wiki/Coricancha ; Vistas (Fordham), "Korikancha and Santo Domingo, Cuzco": https://vistasgallery.ace.fordham.edu/items/show/1750
- Smarthistory, "Introduction to religious art and architecture in early colonial Peru": https://smarthistory.org/religious-art-architecture-colonial-peru/
- The Metropolitan Museum of Art Open Access (all pictures and sculpture; list in game/assets/CREDITS.md).
- Not checked against a page this pass and therefore marked [T]: Harold Wethey, Colonial Architecture and Sculpture in Peru (1949); Teresa Gisbert and Jose de Mesa, Arquitectura andina; Pablo Macera on Andean mural painting.
