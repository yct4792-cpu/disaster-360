/* Audit of the 90 history rows, reviewed 31 Dec 2026.
   verified    = the figure shown was read on the linked authoritative page
   partial     = the page supports the figure only with a stated limit (early count, sum, estimate, older dating)
   quarantined = a claim that could not be confirmed or is disputed; no figure is shown
   unverified  = no record here yet (events.js default); no figure is shown
   Keys are hazard|year|English name, matching base.js. */
const R = '2026-12-31';
const AT = ['报道地点（示意标注）', 'Reported place, approximate marker'];
const rec = (status, date, measure, value, publisher, url, extra = {}) =>
  ({status, date, measure, value, publisher, url, reviewed: R, coord: AT, ...extra});
const V = (...a) => rec('verified', ...a);
const P = (...a) => rec('partial', ...a);
const Q = (date, note, extra = {}) => ({status: 'quarantined', date, note, reviewed: R, ...extra});

const DEATHS = ['死亡人数', 'Deaths'];
const DEAD_MISSING = ['死亡或失踪', 'Dead or missing'];
const n = (zh, en) => ({note: [zh, en]});

const WMO = ['World Meteorological Organization', 'https://public.wmo.int/sites/default/files/2025-07/Table_Records_25Jul2025.pdf'];
const WMOA = ['WMO assessment (NOAA repository)', 'https://repository.library.noaa.gov/view/noaa/52787/noaa_52787_DS1.pdf'];
const SPC = ['NOAA Storm Prediction Center', 'https://origin-west-www-spc.woc.noaa.gov/faq/tornado/killers.html'];
const USGSV = ['US Geological Survey', 'https://www.usgs.gov/faqs/which-volcanic-eruptions-were-deadliest'];
const JET = ['NOAA JetStream', 'https://www.noaa.gov/jetstream/tsunamis/historical-context'];
const HAIYAN = ['ReliefWeb (IFRC final report, NDRRMC count)', 'https://reliefweb.int/report/philippines/philippines-typhoon-haiyan-emergency-appeal-final-report-mdrph014'];
const PMC = ['Peer-reviewed review (PubMed Central)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8414451/'];
const UTX = ['B. Evans (USGS), lecture hosted by UT Austin', 'http://www.as.utexas.edu/neal/nealfest_evans_w.pdf'];

export const AUDIT = {
  /* earthquakes */
  'earthquake|1556|Shaanxi earthquake': V('1556', DEATHS, ['约 83 万（历史估计）', 'about 830,000 (historical estimate)'],
    'US Geological Survey', 'https://www.usgs.gov/programs/earthquake-hazards/cool-earthquake-facts?qt-science_center_objects=0'),
  'earthquake|1960|Valdivia M9.5, Chile': V('22 May 1960', ['矩震级', 'Moment magnitude'], ['Mw 9.5，仪器记录中最大', 'Mw 9.5, largest ever recorded'],
    'US Geological Survey', 'https://www.usgs.gov/programs/earthquake-hazards/cool-earthquake-facts?qt-science_center_objects=0'),
  'earthquake|2008|Sichuan earthquake': V('12 May 2008', DEAD_MISSING, ['87,587', '87,587'],
    'ReliefWeb (IRIN/OCHA, 2010)', 'https://reliefweb.int/report/afghanistan/asia-10-deadliest-quakes'),
  'earthquake|2010|Haiti earthquake': P('12 Jan 2010', DEATHS, ['约 30 万（估计，各来源差异很大）', 'about 300,000 (estimate; sources differ widely)'],
    'US Geological Survey', 'https://www.usgs.gov/publications/overview-2010-haiti-earthquake'),
  'earthquake|2023|Turkey–Syria earthquakes': P('6 Feb 2023', DEATHS, ['约 5.6 万', 'about 56,000'],
    'ReliefWeb / OCHA', 'https://reliefweb.int/disaster/eq-2023-000015-tur',
    n('两国数字相加：土耳其 50,339（2023 年 4 月 5 日）与叙利亚 5,900 以上，日期不同。', 'Sum of two country counts with different dates: Türkiye 50,339 (5 Apr 2023) and Syria over 5,900.')),
  'earthquake|2025|Myanmar earthquake': P('28 Mar 2025', DEATHS, ['3,757 人死亡、116 人失踪', '3,757 dead, 116 missing'],
    'ADRC (AHA Centre update)', 'https://www.adrc.asia/view_disaster_en.php?Lang=en&Key=2742', {asof: '2025-04-23',
    ...n('这是早期统计，之后可能有变化。原来的“约 5,400”在此来源中查不到。', 'An early count that may have changed. The earlier "about 5,400" is not in this source.')}),
  'earthquake|2026|Venezuela twin quakes': Q('June 2026', ['联合国人道事务协调厅有相关情况报告，但本次无法打开核对死亡数字，因此不显示。', 'UN OCHA situation reports exist, but they could not be opened to check a death toll, so no figure is shown.']),

  /* volcanoes */
  'volcano|79|Vesuvius buries Pompeii': P('79 CE', DEATHS, ['约 3,360（估计）', 'about 3,360 (estimate)'], ...USGSV,
    n('原来的“约 1.3 万”找不到权威依据，已改用 USGS 数字。', 'No authoritative support was found for the earlier "about 13,000"; the USGS figure is used.')),
  'volcano|1815|Mount Tambora': V('April 1815', DEATHS, ['约 9.2 万（含饥荒和疾病）', 'about 92,000 (including starvation and disease)'], ...USGSV),
  'volcano|1883|Krakatoa': V('August 1883', DEATHS, ['约 3.6 万', 'about 36,000'], ...USGSV),
  'volcano|1902|Mount Pelée': V('8 May 1902', DEATHS, ['约 3 万', 'about 30,000'], ...USGSV),
  'volcano|1985|Armero mudflow': V('13 Nov 1985', DEATHS, ['约 2.5 万（内华达德鲁伊斯火山泥流）', 'about 25,000 (Nevado del Ruiz lahars)'], ...USGSV),
  'volcano|1991|Mount Pinatubo': P('June 1991', DEATHS, ['约 350（多因屋顶被火山灰压塌）', 'about 350 (mostly roofs collapsing under ash)'], ...USGSV,
    n('原来的“约 800”可能包含之后的疾病死亡，此来源不支持。', 'The earlier "about 800" is not supported by this source.')),

  /* landslides */
  'landslide|1970|Huascarán avalanche, Peru': P('31 May 1970', DEATHS, ['约 1.8 万', 'about 18,000'],
    'US Geological Survey', 'https://www.usgs.gov/programs/landslide-hazards/science/catastrophic-landslides-20th-century-worldwide?qt-science_center__objects=0',
    n('由 7.7 级地震引发；各来源数字不同。', 'Triggered by an M7.7 earthquake; sources differ on the toll.')),
  'landslide|1993|Highland Towers collapse, KL': V('11 Dec 1993', DEATHS, ['48', '48'], 'BERNAMA', 'https://bernama.com/en/news.php?id=2397821'),
  'landslide|1999|Vargas tragedy': P('December 1999', DEATHS, ['约 1.9 万（估计）', 'about 19,000 (estimate)'],
    'US Geological Survey', 'https://pubs.usgs.gov/fs/fs-0103-01/fs-0103-01.pdf'),
  'landslide|2022|Batang Kali landslide': P('December 2022', DEATHS, ['至少 30，搜救第 9 天又寻获最后一人', 'at least 30, with the last victim found on day nine'],
    'BERNAMA', 'https://www.bernama.com/en/news.php?id=2150161', {asof: '2022-12-22'}),

  /* avalanches and mass flows */
  'avalanche|2026|Nepal–Tibet rock-ice avalanche and flood': P('26 Aug 2026', ['尼泊尔境内', 'In Nepal'], ['1,455 人死亡、5,285 人仍失踪', '1,455 dead, 5,285 still missing'],
    'UN Nepal situation report 11 (NDRRMA count)', 'https://nepal.un.org/sites/default/files/2026-10/Nepal%20Rasuwa-Bhotekoshi%20Flood%20Situation%20Report%20No.11_20261012_0.pdf',
    {asof: '2026-10-03', ...n('岩冰崩引发的山洪（见 ICIMOD）。数字仍在变化；原来注明 12 月 3 日的另一组数字无法核实，已撤下。', 'A flash flood set off by an ice-rock avalanche (see ICIMOD). Counts are still changing; a different set dated 3 December could not be confirmed and was removed.')}),

  /* tsunamis */
  'tsunami|1755|Lisbon quake and tsunami': P('1 Nov 1755', DEATHS, ['约 5 万（估计）', 'about 50,000 (estimate)'], ...JET),
  'tsunami|1896|Sanriku tsunami': V('15 June 1896', DEATHS, ['27,122', '27,122'], ...JET),
  'tsunami|2004|Indian Ocean tsunami': V('26 Dec 2004', DEATHS, ['227,899（整个印度洋事件）', '227,899 (whole Indian Ocean event)'], ...JET),
  'tsunami|2004|Tsunami in Penang': P('26 Dec 2004', ['马来西亚全国', 'All of Malaysia'], ['68 人死亡、6 人失踪', '68 dead, 6 missing'],
    'ADRC (OCHA situation report 18)', 'https://www.adrc.asia/view_disaster_en.php?Lang=en&Key=791', {asof: '2005-01-14', parent: 'tsunami-3',
    scope: ['马来西亚全国，未单列槟城', 'National figure; Penang is not listed separately'],
    ...n('这是印度洋海啸的一部分，已包含在总数内，不可再相加。', 'Part of the Indian Ocean event and already inside its total; never add the two.')}),
  'tsunami|2011|Tōhoku tsunami': P('11 Mar 2011', DEATHS, ['18,453', '18,453'], ...JET,
    n('可能包含地震本身造成的死亡。', 'May include deaths from the earthquake itself.')),
  'tsunami|2018|Sulawesi quake and tsunami': V('28 Sep 2018', DEATHS, ['4,340（地震、海啸与液化合计，其中海啸约 1,252）', '4,340 (quake, tsunami and liquefaction; about 1,252 from the tsunami)'],
    'NOAA NCEI', 'https://www.ngdc.noaa.gov/hazard/28sep2018.html'),

  /* floods and surge */
  'flood|2021|Malaysia floods, Dec 2021': V('December 2021', DEATHS, ['54 人死亡、2 人失踪', '54 dead, 2 missing'],
    'ReliefWeb (IFRC DREF final report)', 'https://reliefweb.int/report/malaysia/malaysia-flash-floods-dref-operation-ndeg-mdrmy008-final-report'),
  'surge|1953|Dutch storm surge': V('1 Feb 1953', ['荷兰死亡人数', 'Deaths in the Netherlands'], ['1,836', '1,836'],
    'Rijkswaterstaat', 'https://www.rijkswaterstaat.nl/en/news/archive/2025/11/dutch-storm-surge-barriers-forever-prepared'),
  'surge|2005|Katrina floods New Orleans': V('August 2005', DEATHS, ['1,392（整场飓风）', '1,392 (the whole hurricane)'],
    'US National Weather Service', 'https://www.weather.gov/lix/katrina_anniversary'),
  'surge|2013|Haiyan surge, Tacloban': P('8 Nov 2013', DEATHS, ['约 6,300（整个台风，多数因风暴潮）', 'about 6,300 (the whole typhoon, mostly from surge)'], ...HAIYAN),

  /* gas release */
  'limnic|1984|Lake Monoun': V('August 1984', DEATHS, ['37', '37'], ...UTX),
  'limnic|1986|Lake Nyos disaster': V('August 1986', DEATHS, ['约 1,700', 'about 1,700'], ...UTX),

  /* severe storms */
  'tornado|1925|Tri-State tornado': V('18 Mar 1925', DEATHS, ['695', '695'], ...SPC),
  'tornado|1989|Daulatpur–Saturia tornado': P('26 Apr 1989', DEATHS, ['约 1,300（估计）', 'about 1,300 (estimate)'], ...WMO),
  'tornado|2011|Joplin tornado': V('22 May 2011', DEATHS, ['158', '158'], ...SPC),
  'tornado|2013|Moore EF5 tornado': V('20 May 2013', DEATHS, ['24', '24'], 'US National Weather Service', 'https://www.weather.gov/oun/events-20130520'),
  'thunder|1994|Dronka fuel fire, Egypt': V('2 Nov 1994', DEATHS, ['469', '469'], ...WMO,
    n('闪电引燃油罐，燃油顺洪水流入村庄。', 'Lightning set fuel tanks alight and burning fuel was carried into the village by floodwater.')),
  'hail|1888|Moradabad hailstorm': V('April 1888', DEATHS, ['246', '246'], ...WMOA,
    n('不同 WMO 文件写的是 4 月 20 日或 30 日。', 'WMO documents give either 20 or 30 April.')),
  'hail|2010|Vivian record hailstone': V('23 July 2010', ['直径', 'Diameter'], ['20.3 厘米（重 0.88 千克）', '20.3 cm (0.88 kg)'],
    'US National Weather Service', 'https://www.weather.gov/abr/vivianhailstone'),

  /* cyclones */
  'cyclone|1737|Calcutta cyclone': Q('1737', ['常引用的 30 万人及受灾地点缺乏可靠依据。', 'The often-quoted 300,000 and the location are not reliably established.'],
    {publisher: 'NOAA repository review', url: 'https://repository.library.noaa.gov/view/noaa/59765/noaa_59765_DS1.pdf'}),
  'cyclone|1970|Bhola cyclone': P('12–13 Nov 1970', DEATHS, ['约 30 万（估计）', 'about 300,000 (estimate)'], ...WMO,
    n('也有高达 50 万的说法，依据较弱。', 'Figures up to 500,000 are quoted on weaker evidence.')),
  'cyclone|1991|Bangladesh cyclone': P('April 1991', DEATHS, ['约 14 万', 'about 140,000'],
    'NOAA repository review', 'https://repository.library.noaa.gov/view/noaa/59765/noaa_59765_DS1.pdf'),
  'cyclone|2008|Cyclone Nargis': V('May 2008', DEAD_MISSING, ['138,373（死亡 84,537，失踪 53,836）', '138,373 (84,537 dead, 53,836 missing)'],
    'ReliefWeb', 'https://reliefweb.int/report/myanmar/number-dead-and-missing-myanmar-cyclone-raised-138000'),
  'cyclone|2013|Typhoon Haiyan': V('8 Nov 2013', DEATHS, ['约 6,300（另有约 1,061 人失踪）', 'about 6,300 (with about 1,061 missing)'], ...HAIYAN),

  /* winter */
  'blizzard|2021|Texas winter storm': P('February 2021', ['德州死亡人数', 'Deaths in Texas'], ['246（官方确认）', '246 (officially confirmed)'],
    'Texas Department of State Health Services', 'https://www.dshs.texas.gov/sites/default/files/news/updates/SMOC_FebWinterStorm_MortalitySurvReport_12-30-21.pdf',
    n('超额死亡的研究估计更高，这里只列官方确认数。', 'Excess-death studies give higher numbers; only the confirmed state count is shown.')),
  'icestorm|1998|North American ice storm': P('January 1998', DEATHS, ['近 40', 'nearly 40'],
    'US National Weather Service', 'https://www.weather.gov/media/btv/events/IceStorm1998.pdf'),

  /* dust and fire */
  'sandstorm|1935|Black Sunday, Dust Bowl': V('14 Apr 1935', ['沙尘暴长度', 'Storm length'], ['约 1,300 公里（800 英里）', 'about 800 miles (1,300 km)'],
    'US National Weather Service', 'https://www.weather.gov/ddc/BlackSunday1935'),
  'wildfire|1871|Peshtigo fire': P('8 Oct 1871', DEATHS, ['1,200 以上（其中佩什蒂戈镇约 800）', '1,200+ (about 800 in Peshtigo)'],
    'US National Weather Service', 'https://www.weather.gov/grb/peshtigofire'),
  'wildfire|2009|Black Saturday': V('7 Feb 2009', DEATHS, ['173', '173'],
    'Victorian Bushfires Royal Commission', 'http://royalcommission.vic.gov.au/Commission-Reports/Final-Report/Volume-1/Intro-pages/Introduction.html'),
  'wildfire|2023|Lahaina fire': P('8 Aug 2023', DEATHS, ['至少 102', 'at least 102'],
    'County of Maui', 'https://www.mauicounty.gov/DocumentCenter/View/154332/2025-07-14-Mayors-Seventeenth-Emergency-Proclamation-Wildfires', {asof: '2025-07-14'}),
  'wildfire|2025|Los Angeles fires': P('7 Jan 2025', ['伊顿火灾确认平民死亡', 'Confirmed civilian deaths, Eaton Fire'], ['19', '19'],
    'CAL FIRE', 'https://www.fire.ca.gov/incidents/2025/1/7/eaton-fire',
    n('只是两场主要火灾之一（另一场为帕利塞德），不是总数。', 'Only one of the two main fires (the other is Palisades), not the total.')),

  /* heat */
  'heatwave|2003|European heatwave': P('Summer 2003', ['超额死亡估计', 'Estimated excess deaths'], ['约 7 万', 'about 70,000'], ...PMC),
  'heatwave|2010|Russian heatwave': P('Summer 2010', ['超额死亡估计', 'Estimated excess deaths'], ['约 5.5 万', 'about 55,000'], ...PMC),
  'heatwave|2024|European heatwaves 2024': V('1 Jun – 30 Sep 2024', ['高温相关死亡（模型估计）', 'Heat-related deaths (modelled)'], ['约 62,775', 'about 62,775'],
    'ISGlobal / Nature Medicine (EurekAlert)', 'https://www.eurekalert.org/news-releases/1098499'),
  'heatwave|2026|European heatwaves 2026': V('1 Jun – 31 Aug 2026', ['高温相关死亡（模型估计）', 'Heat-related deaths (modelled)'], ['超过 5 万（854 个城市区域）', 'more than 50,000 (854 urban areas)'],
    'London School of Hygiene & Tropical Medicine', 'https://www.lshtm.ac.uk/newsevents/news/2026/more-50000-heat-related-deaths-estimated-european-urban-areas-during-summer',
    n('只覆盖 30 国的城市区域（约 40% 人口），不能与 2024 年的全欧估计直接比较。', 'Covers urban areas in 30 countries (about 40% of people), so it is not directly comparable with the 2024 continent-wide estimate.')),

  /* locusts */
  'locust|2020|East Africa locust crisis': P('2019–2021', ['肯尼亚情况', 'In Kenya'], ['约 70 年未见的蝗灾', 'first locust invasion in about 70 years'],
    'Food and Agriculture Organization', 'https://www.fao.org/newsroom/detail/fao-desert-locust-campaign-east-africa-upsurge-supressed-kenya-free-from-desert-locust/en'),

  /* space */
  'asteroid|-66000000|Chicxulub impact': P('about 66 million years ago', ['影响', 'Effect'], ['与包括恐龙在内的大灭绝有关', 'linked to a mass extinction that included the dinosaurs'],
    'NASA Jet Propulsion Laboratory', 'https://www.jpl.nasa.gov/news/a-smoking-gun-for-dinosaur-extinction/',
    n('该页面较早，写的是约 6500 万年前；现在常用约 6600 万年。', 'This older page says about 65 million years; about 66 million is the current usual dating.')),
  'asteroid|1908|Tunguska event': V('30 June 1908', ['森林倒伏面积', 'Forest flattened'], ['约 2,150 平方公里（830 平方英里）', 'about 830 sq mi (2,150 km²)'],
    'NASA', 'https://www.nasa.gov/history/115-years-ago-the-tunguska-asteroid-impact-event/'),
  'asteroid|2013|Chelyabinsk meteor': V('15 Feb 2013', ['空中爆炸能量', 'Air-burst energy'], ['约 500 千吨 TNT 当量', 'about 500 kilotons of TNT'],
    'NASA', 'https://www.nasa.gov/history/115-years-ago-the-tunguska-asteroid-impact-event/'),
  'solar|1859|Carrington event': V('1–2 Sep 1859', ['影响', 'Effect'], ['电报线出现强电流，部分电报局起火', 'strong currents shocked telegraph operators and started small fires'],
    'NOAA', 'https://www.noaa.gov/heritage/stories/five-historically-huge-solar-events'),
  'solar|1989|Quebec blackout': V('March 1989', ['停电人数', 'People without power'], ['约 600 万', 'about 6 million'],
    'NASA Goddard', 'https://pwg.gsfc.nasa.gov/istp/outreach/cmeposter/blackout.html'),
  'solar|2024|May 2024 solar storm': V('10–11 May 2024', ['磁暴等级', 'Storm level'], ['G5（最高级）', 'G5, the top of the scale'],
    'NASA Earth Observatory', 'https://science.nasa.gov/earth/earth-observatory/historic-geomagnetic-storm-dazzles-152815/'),
  /* added later in the same review */
  'volcano|2022|Hunga Tonga eruption': V('15 Jan 2022', ['影响', 'Effect'], ['气压波传遍全球，持续数天', 'pressure waves recorded around the world for days'],
    'US Geological Survey', 'https://www.usgs.gov/news/science-snippet/volcanic-explosion-penetrates-both-upper-atmosphere-and-upper-crust-around'),
  'avalanche|1999|Galtür avalanche': V('23 Feb 1999', DEATHS, ['31（次日瓦尔祖尔另有 7 人）', '31 (7 more at Valzur the next day)'],
    'International Snow Science Workshop paper', 'https://arc.lib.montana.edu/snow-science/objects/issw-2000-514-518.pdf'),
  'sinkhole|2010|Guatemala City sinkhole': P('May 2010', ['大小（初步估计）', 'Size (early estimate)'], ['宽约 20 米、深约 30 米', 'about 20 m wide and 30 m deep'],
    'The Christian Science Monitor, citing CONRED', 'https://www.csmonitor.com/World/Americas/2010/0601/Guatemala-City-sinkhole-so-big-so-round-it-doesn-t-seem-real'),
  'sinkhole|2024|Masjid India sinkhole, KL': V('23 Aug 2024', ['失踪人数', 'Missing'], ['1 人（搜救 9 天后停止）', '1 (search ended after nine days)'],
    'BERNAMA', 'https://bernama.com/en/general/news.php?id=2554083'),
  'hail|1986|Gopalganj hailstorm': V('14 April 1986', ['最重冰雹', 'Heaviest hailstone'], ['1.02 千克（世界纪录）', '1.02 kg (world record)'], ...WMO,
    n('此 WMO 条目只确认冰雹重量；原来的死亡人数不在其中，故不显示。', 'This WMO entry confirms the hailstone weight only; the earlier death toll is not in it, so it is not shown.'))
};
