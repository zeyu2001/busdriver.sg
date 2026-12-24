// Everything to find, with its place and its words. The places are fixed, so everybody plays in the same city. They were searched and checked by a
// script: open ground, not inside a building or in the water, and a walkable way from the road. The facts on the tickets are true: keep them so.

export interface Thing { id: string; x: number; z: number; /** height to float over, when not the pavement */ y?: number; name: string; text: string; hint: string }

/** Packets on tables, stall counters and bus stop seats. 'first' has no place of its own: it waits at the bus stop nearest to where you first get off. */
export const TISSUE: Thing[] = [
  { id: 'first', x: 0, z: 0, y: -0.2, name: 'The first packet', text: 'One packet, whole bench. Somebody choped the bus stop.', hint: 'Get off the bus and look at the nearest bus stop.' },
  { id: 'maxwell', x: -806.4, z: 1363.7, name: 'Maxwell table', text: 'This table is taken. The one beside it also. The queue also.', hint: 'Maxwell Food Centre, at the tables outside.' },
  { id: 'amoy', x: -609.2, z: 1506.9, y: 0.12, name: 'Amoy Street counter', text: 'Eleven forty-five. One packet is holding lunch for the whole office.', hint: 'Amoy Street Food Centre, before the office crowd.' },
  { id: 'complex', x: -989.9, z: 841.9, name: 'Chinatown Complex table', text: 'So many stalls upstairs. He choped first, then went to think.', hint: 'Outside Chinatown Complex.' },
  { id: 'laupasat', x: -119.7, z: 1401.3, y: 0.12, name: 'Lau Pa Sat counter', text: 'Choped for satay at seven tonight. Very early. Very sure.', hint: 'Lau Pa Sat, near the satay.' },
  { id: 'tekka', x: -99.5, z: -1392.5, y: 0.12, name: 'Tekka counter', text: 'The biryani queue is long. The tissue does not mind.', hint: 'Tekka Centre, follow the biryani.' },
  { id: 'newton', x: -1302.4, z: -2107, y: 0.12, name: 'Newton counter', text: 'A tourist tried to bring this to lost and found.', hint: 'Newton Food Centre, steps from the bus stop.' },
  { id: 'goldenmile', x: 1319.5, z: -1109.9, name: 'Golden Mile table', text: 'Taken by one recruit, buying for the whole bunk.', hint: 'Golden Mile Food Centre, on Beach Road.' },
  { id: 'albert', x: 257.7, z: -906.7, name: 'Albert Centre table', text: 'Three generations will sit here later. For now, tissue.', hint: 'Albert Centre, behind the Bugis crowds.' },
  { id: 'honglim', x: -700.7, z: 874.2, name: 'Hong Lim counter', text: 'Curry chicken noodle queue. See you in forty minutes.', hint: 'Hong Lim Food Centre, near Chinatown station.' },
  { id: 'zion', x: -2320.9, z: 44.3, name: 'Zion Riverside table', text: 'River view, small breeze, one seat. Of course taken.', hint: 'Zion Riverside, by the river.' },
  { id: 'tiongbahru', x: -2188.9, z: 858.4, y: 0.12, name: 'Tiong Bahru counter', text: 'Chwee kueh first, marketing second.', hint: 'Tiong Bahru Market.' },
  { id: 'berseh', x: 524.9, z: -1595.5, y: 0.12, name: 'Berseh counter', text: 'Old place, old fan, old friend coming. Seat taken.', hint: 'Berseh Food Centre, in Jalan Besar.' },
  { id: 'satay', x: 1833.9, z: 1187.6, name: 'Satay by the Bay table', text: 'Ten sticks minimum. One packet also minimum.', hint: 'The food centre at the far end of the Gardens.' },
  { id: 'gluttons', x: 539.5, z: 384.7, name: 'Gluttons Bay table', text: 'Best seat for the fireworks. Choped since June.', hint: 'Beside the Esplanade, facing the bay.' },
  { id: 'northbridge', x: 1304.2, z: -1424, y: 0.12, name: 'North Bridge Road counter', text: 'Uncle sits here since 1985. The tissue is newer.', hint: 'The market at the top end of North Bridge Road.' },
  { id: 'beo', x: -2740.1, z: 439, y: 0.12, name: 'Beo Crescent counter', text: 'The curry rice auntie knows whose this is.', hint: 'Beo Crescent, north of Tiong Bahru station.' },
  { id: 'havelock', x: -2507.2, z: 554, y: 0.12, name: 'Havelock Road counter', text: 'He went to buy one drink only. Twenty minutes already.', hint: 'The cooked food centre off Havelock Road.' },
  { id: 'market', x: -181, z: 907.6, name: 'Market Street table', text: 'Big office upstairs, big bonus. Still chope with tissue.', hint: 'Market Street, between the bank towers.' },
  { id: 'kukoh', x: -1349, z: 528, name: 'Jalan Kukoh table', text: 'Four uncles, one chessboard, one packet.', hint: 'Jalan Kukoh, up the slope from the river.' },
  { id: 'everton', x: -1442.5, z: 1759.4, y: 0.12, name: 'Everton Park counter', text: 'Two kosong, one egg. Sitting here. Confirm.', hint: 'Everton Park, behind the Pinnacle.' },
  { id: 'peoples', x: -1044.7, z: 911.8, name: 'People\'s Park table', text: 'The mala is so strong, this tissue will be used for real.', hint: 'People\'s Park, across from Chinatown.' },
  { id: 'chijmes', x: -100.5, z: -210, y: -0.2, name: 'CHIJMES bus stop', text: 'A whole seat, reserved for a lady with four paper bags.', hint: 'A bus stop near CHIJMES.' },
  { id: 'concorde', x: -1132.3, z: -828.4, y: -0.2, name: 'Orchard Road bus stop', text: 'Cold mall behind, cold mall in front. He waits in the middle.', hint: 'A bus stop on Orchard Road, near the Concorde.' },
  { id: 'bencoolen', x: -224.8, z: -588.9, y: -0.2, name: 'Bencoolen bus stop', text: 'Exam at nine. Left in a hurry. Good luck, whoever you are.', hint: 'A bus stop across from Bencoolen station.' },
  { id: 'dhoby', x: -754.7, z: -568.5, y: -0.2, name: 'Dhoby Ghaut bus stop', text: 'Three train lines under his feet. He waits for the bus.', hint: 'A bus stop by Dhoby Ghaut station.' },
  { id: 'somerset', x: -1462, z: -803.3, y: -0.2, name: 'Somerset bus stop', text: 'The shopping bags took all the other seats.', hint: 'The bus stop at Somerset station.' },
  { id: 'makepeace', x: -999.4, z: -2019.2, y: -0.2, name: 'Makepeace Road bus stop', text: 'A quiet stop. Even the tissue looks relaxed.', hint: 'Bukit Timah Road, just after Makepeace Road.' },
  { id: 'kk', x: -659.1, z: -1871.1, y: -0.2, name: 'Hospital bus stop', text: 'New father. Has not slept, forgot his tissue, very happy.', hint: 'The bus stop at the women and children\'s hospital.' },
  { id: 'littleindia', x: -313.3, z: -1506, y: -0.2, name: 'Little India bus stop', text: 'Bought flowers, okra and two saris. Forgot this.', hint: 'The bus stop at Little India station.' },
];

/** seed picks coat and pose in props: under 0.4 tabby, under 0.62 black, above that white and ginger; from 0.5 up it lies like a loaf. h = which way it looks. */
export interface Cat extends Thing { seed: number; h: number; coat: string }
export const CATS: Cat[] = [
  { id: 'ginger', x: -2183.2, z: 860.5, h: 1.6, seed: 0.78, coat: '#d98a45', name: 'Ah Ginger', text: 'Runs the market from the fish end. Everybody pays, nobody complains.', hint: 'Somewhere near Tiong Bahru Market. Follow the smell of fish.' },
  { id: 'kopio', x: -986.6, z: 839.3, h: 0.6, seed: 0.56, coat: '#33302f', name: 'Kopi O', text: 'Black, no sugar. Sits up straight when the aunties bring breakfast.', hint: 'Outside Chinatown Complex. Very black, so look at the shadows twice.' },
  { id: 'masala', x: -102.6, z: -1393.5, h: 1, seed: 0.2, coat: '#8a6a48', name: 'Masala', text: 'Has slept in every spice shop in Tekka. Never sneezed once.', hint: 'Tekka Centre, on the Serangoon Road side.' },
  { id: 'songket', x: 811.3, z: -944.1, h: 2.2, seed: 0.31, coat: '#8a6a48', name: 'Songket', text: 'Stripes so fine, the textile shops ask where she buys.', hint: 'Kampong Glam, in the lanes near the big golden dome.' },
  { id: 'lobby', x: -1195.3, z: 1816.5, h: 0.4, seed: 0.86, coat: '#d9b48c', name: 'Lift Lobby', text: 'Fifty storeys above, and has never taken the lift.', hint: 'The void deck of the Pinnacle at Duxton.' },
  { id: 'corporal', x: -791, z: -57, h: 0.8, seed: 0.12, coat: '#8a6a48', name: 'Corporal', text: 'Guards the old fort on the hill. Mostly asleep on duty.', hint: 'High up on Fort Canning, under the big trees.' },
  { id: 'jasmine', x: 27.1, z: -1620.5, h: 1.4, seed: 0.68, coat: '#e2cfb4', name: 'Jasmine', text: 'The garland sellers feed her first. She smells better than the bus.', hint: 'Beside the temple on Serangoon Road, where they sell flowers.' },
  { id: 'sotong', x: 268, z: 697, h: 2.65, seed: 0.52, coat: '#33302f', name: 'Sotong', text: 'Watches the Merlion all day, still waiting for a fish to come out.', hint: 'Right beside the Merlion.' },
  { id: 'fourd', x: 254, z: -905, h: 1.2, seed: 0.92, coat: '#d98a45', name: '4D', text: 'Sleeps outside a different number every night. Uncles take note.', hint: 'Albert Centre, where the uncles discuss numbers.' },
  { id: 'towkay', x: -590, z: 1330, h: 0.9, seed: 0.36, coat: '#8a6a48', name: 'Towkay', text: 'Owns nothing, inspects everything. The lunch crowd stands up for him.', hint: 'Off Amoy Street, behind the old shophouses.' },
  { id: 'suite', x: 224, z: -173, h: -1.9, seed: 0.72, coat: '#e2cfb4', name: 'Suite', text: 'Long-staying guest at Raffles. Never checked in.', hint: 'On the pavement outside Raffles Hotel.' },
  { id: 'tensticks', x: 1835, z: 1187, h: 0.3, seed: 0.26, coat: '#8a6a48', name: 'Ten Sticks', text: 'Knows ten is the minimum order. Waits for number eleven.', hint: 'Where the satay smoke goes, at the far end of the Gardens.' },
];

export interface Ticket extends Thing { paper: string; fare: string }
export const TICKETS: Ticket[] = [
  { id: 'queen', x: 530.8, z: -1169.8, paper: '#f3e2a0', fare: '45', name: 'Queen Street', text: 'Buses to Johor Bahru have left from around here since the 1950s. This terminal opened in 1985.', hint: 'By the terminal where the Johor Bahru buses start.' },
  { id: 'goldenmile', x: 1505.9, z: -1071.8, paper: '#f0c9a8', fare: '80', name: 'Golden Mile', text: 'Coaches to Hat Yai used to leave from here. In 2021 the building was gazetted for conservation.', hint: 'Behind Golden Mile Complex, on the side nobody photographs.' },
  { id: 'double', x: -535.3, z: 2048.9, paper: '#cfe3c0', fare: '60', name: 'Upper deck', text: 'The first double-deckers in service, in 1977, ran between Tampines Way and Shenton Way.', hint: 'Shenton Way, at the bus terminal.' },
  { id: 'lane', x: -521, z: 1629, paper: '#f3e2a0', fare: '40', name: 'Bus lane', text: 'The first reserved bus lanes were on Robinson Road and Maxwell Road, in February 1974.', hint: 'Between Robinson Road and Maxwell Road, off the bus lane.' },
  { id: 'cavenagh', x: 52, z: 748, paper: '#d8d3ea', fare: '15', name: 'Cavenagh Bridge', text: 'The old notice is still on the bridge: nothing over 3 hundredweight, and no cattle or horses.', hint: 'Beside the Fullerton, at the foot of the oldest bridge.' },
  { id: 'clifford', x: 172, z: 955, paper: '#f2b8a8', fare: '20', name: 'Red Lamp Pier', text: 'Clifford Pier opened in 1933. Many called it Red Lamp Pier, after the light that hung there.', hint: 'Collyer Quay, right at the edge of the water.' },
  { id: 'rickshaw', x: -931.8, z: 1583.9, paper: '#f3e2a0', fare: '5', name: 'Rickshaw station', text: 'The corner building with the little tower dates from 1903. Rickshaws were registered there.', hint: 'Where Neil Road meets Tanjong Pagar Road.' },
  { id: 'tram', x: -621.3, z: 948.7, paper: '#cfe3c0', fare: '10', name: 'South Bridge Road', text: 'Electric trams ran down this road from 1905 to 1927.', hint: 'Just off South Bridge Road, near Upper Cross Street.' },
  { id: 'kit', x: -894.1, z: 2061, paper: '#d8d3ea', fare: '12', name: 'Bus in a box', text: 'The first trolleybuses came as kits in 1926 and were put together at the Tanjong Pagar docks.', hint: 'Tanjong Pagar, near the end of Tras Street.' },
  { id: 'lasttrolley', x: -1441, z: 1477.2, paper: '#f0c9a8', fare: '25', name: 'Last trolleybus', text: 'The last trolleybus ran on 16 December 1962, from Paya Lebar to Outram Road.', hint: 'Outram, against a white wall with many windows.' },
  { id: 'mosquito', x: -2385.9, z: 1018.1, paper: '#cfe3c0', fare: '5', name: 'Mosquito bus', text: 'In the 1920s and 30s, small seven-seat "mosquito buses" buzzed all over town.', hint: 'Between the curved flats of Tiong Bahru.' },
  { id: 'nicoll', x: 1362, z: -560, paper: '#f3e2a0', fare: '30', name: 'Nicoll Highway', text: 'Nicoll Highway and Merdeka Bridge were opened on the same day, 17 August 1956.', hint: 'The grass between Nicoll Highway and the Kallang water.' },
  { id: 'kerbau', x: -219.9, z: -1448.2, paper: '#f0c9a8', fare: '15', name: 'Kerbau Road', text: 'Kerbau is Malay for buffalo. This was cattle country once, and the name stayed.', hint: 'Behind the colourful flats at Tekka.' },
  { id: 'sheares', x: 1150, z: 428, paper: '#d8d3ea', fare: '50', name: 'Sheares Bridge', text: 'The big bridge opened in September 1981 and is named after Singapore\'s second president.', hint: 'On the grass between the Flyer and the big bridge.' },
  { id: 'southpier', x: 1236, z: 2505, paper: '#f2b8a8', fare: '90', name: 'Last stop, sea', text: 'When Clifford Pier closed in 2006, the island ferries moved here, to Marina South Pier.', hint: 'As far south as Marina South goes. Then a bit more.' },
  { id: 'punch', x: -684, z: 692, paper: '#cfe3c0', fare: '45', name: 'Punched ticket', text: 'Before coin boxes, a conductor walked down the bus and punched a hole where you got on.', hint: 'Under an overhead bridge near Clarke Quay station.' },
];

/** r = half its width, h = its height, near = metres within which just looking is enough, far = within which the photo key works. */
export interface Postcard extends Thing { r: number; h: number; near: number; far: number }
export const POSTCARDS: Postcard[] = [
  { id: 'merlion', x: 276, z: 682, r: 6, h: 9, near: 120, far: 380, name: 'The Merlion', text: 'Half lion, half fish, full-time fountain.', hint: 'At the mouth of the river, spitting.' },
  { id: 'mbs', x: 945, z: 1035, r: 130, h: 200, near: 430, far: 1600, name: 'Marina Bay Sands', text: 'Somebody parked a ship on the roof and never came back.', hint: 'Three towers and a boat. You cannot miss it.' },
  { id: 'esplanade', x: 360, z: 350, r: 80, h: 30, near: 210, far: 480, name: 'The Esplanade', text: 'The architects never said durian. Everybody else did.', hint: 'Two spiky shells by the bay.' },
  { id: 'flyer', x: 1238, z: 397, r: 75, h: 165, near: 300, far: 1100, name: 'Singapore Flyer', text: 'One round, thirty minutes. Still faster than Orchard Road on Saturday.', hint: 'The big wheel at the edge of Marina Centre.' },
  { id: 'supertree', x: 1330, z: 1222, r: 60, h: 45, near: 230, far: 700, name: 'Supertree Grove', text: 'Trees that never drop one leaf. The sweepers approve.', hint: 'Giant trees in the Gardens, purple at night.' },
  { id: 'artsci', x: 805, z: 759, r: 45, h: 50, near: 230, far: 700, name: 'ArtScience Museum', text: 'A lotus, or a hand asking for more kopi.', hint: 'A white flower at the edge of the bay.' },
  { id: 'gallery', x: -59, z: 303, r: 62, h: 40, near: 190, far: 420, name: 'National Gallery', text: 'City Hall and the old Supreme Court, now one big house for pictures.', hint: 'Columns and a green dome, facing the Padang.' },
  { id: 'fullerton', x: 121, z: 754, r: 42, h: 36, near: 160, far: 450, name: 'The Fullerton', text: 'Used to be the General Post Office. Now the letters have room service.', hint: 'Grey columns where the river meets the bay.' },
  { id: 'raffles', x: 224, z: -173, r: 55, h: 16, near: 150, far: 300, name: 'Raffles Hotel', text: 'White walls, tall palms, and one drink that costs ten chicken rices.', hint: 'A white hotel on Beach Road.' },
  { id: 'museum', x: -452, z: -388, r: 48, h: 28, near: 160, far: 340, name: 'National Museum', text: 'The oldest museum in the country, and the coolest room on a hot day.', hint: 'A white dome on Stamford Road.' },
  { id: 'ion', x: -2224, z: -1220, r: 45, h: 60, near: 180, far: 500, name: 'ION Orchard', text: 'Went in for one thing. Came out four basements later.', hint: 'Glass and curves on top of Orchard station.' },
  { id: 'sultan', x: 777, z: -1021, r: 30, h: 35, near: 170, far: 420, name: 'Masjid Sultan', text: 'Look just under the dome: a band of glass bottle ends, given by ordinary families.', hint: 'A golden dome in Kampong Glam.' },
  { id: 'relic', x: -859, z: 1264, r: 34, h: 30, near: 160, far: 360, name: 'Buddha Tooth Relic Temple', text: 'There is a garden on the roof, with orchids. Very quiet up there.', hint: 'Red and gold, five storeys, in Chinatown.' },
  { id: 'mariamman', x: -769, z: 1140, r: 40, h: 16, near: 130, far: 280, name: 'Sri Mariamman Temple', text: 'The oldest Hindu temple in Singapore, from 1827. Everyone looks up here, bus captains too.', hint: 'A tower full of figures on South Bridge Road.' },
  { id: 'veera', x: 28, z: -1620, r: 18, h: 15, near: 130, far: 280, name: 'Sri Veeramakaliamman Temple', text: 'Bells, jasmine, and a tower with a thousand things to look at.', hint: 'On Serangoon Road, past Tekka.' },
  { id: 'laupasat', x: -133, z: 1392, r: 32, h: 20, near: 160, far: 320, name: 'Lau Pa Sat', text: 'Iron from Glasgow, finished in 1894. The satay came later.', hint: 'A clock tower among the bank towers.' },
  { id: 'pinnacle', x: -1191, z: 1819, r: 75, h: 156, near: 380, far: 1200, name: 'The Pinnacle@Duxton', text: 'Seven blocks, fifty storeys. Drop your slipper up there, say goodbye to it.', hint: 'Very tall flats joined by bridges in the sky.' },
  { id: 'policestn', x: -384, z: 216, r: 34, h: 25, near: 150, far: 340, name: 'Old Hill Street Police Station', text: 'More than nine hundred windows, every colour. Think of the window cleaner.', hint: 'Rainbow shutters near Clarke Quay.' },
];

/** The kopi-dex: ids are the ones the drinks stalls on foot use (foot/town.ts DRINKS). price = what a stall should ask. The rest is for the picture. */
export interface Drink { id: string; name: string; text: string; price: number; liquid: string; ice?: boolean; top?: string }
export const DRINKS: Drink[] = [
  { id: 'kopi', name: 'Kopi', text: 'Coffee with condensed milk. The one everybody means.', price: 1.4, liquid: '#8a5228' },
  { id: 'kopi_o', name: 'Kopi-O', text: 'Black, with sugar. O is black in Hokkien.', price: 1.3, liquid: '#2c150a' },
  { id: 'kopi_c', name: 'Kopi-C', text: 'Evaporated milk and sugar. Smoother than kopi.', price: 1.5, liquid: '#9a6434' },
  { id: 'kopi_kosong', name: 'Kopi-O kosong', text: 'Black, no sugar. Kosong is Malay for empty.', price: 1.3, liquid: '#1d0d06' },
  { id: 'kopi_siew_dai', name: 'Kopi siew dai', text: 'Less sweet. For people who just went for a check-up.', price: 1.5, liquid: '#7c4822' },
  { id: 'kopi_gah_dai', name: 'Kopi gah dai', text: 'More sweet. Dessert, but in a cup.', price: 1.5, liquid: '#a4683a' },
  { id: 'kopi_gao', name: 'Kopi gao', text: 'Thick and strong. Good luck sleeping.', price: 1.6, liquid: '#5c3014' },
  { id: 'kopi_po', name: 'Kopi po', text: 'Thin and light. For the second cup, or the third.', price: 1.4, liquid: '#b07a4a' },
  { id: 'kopi_peng', name: 'Kopi peng', text: 'With ice. The correct answer from noon to four.', price: 1.9, liquid: '#8a5228', ice: true },
  { id: 'teh_tarik', name: 'Teh tarik', text: 'Pulled tea. Poured from up here to down there until it foams.', price: 1.8, liquid: '#c47a3c', top: '#f0d9b4' },
  { id: 'teh_c_peng', name: 'Teh-C peng', text: 'Tea, evaporated milk, ice. Stir first, the sugar is hiding.', price: 1.9, liquid: '#cf8a4c', ice: true },
  { id: 'yuan_yang', name: 'Yuan yang', text: 'Coffee and tea in one cup. Cannot decide, no need to decide.', price: 2, liquid: '#9c5a2a', top: '#7a4320' },
  { id: 'milo_dinosaur', name: 'Milo dinosaur', text: 'Iced Milo with a hill of dry powder on top.', price: 3.5, liquid: '#6b3f24', ice: true, top: '#4a2814' },
  { id: 'bandung', name: 'Bandung', text: 'Rose syrup and milk. Pink and cold, at every wedding.', price: 2.2, liquid: '#f08fb0', ice: true },
];
