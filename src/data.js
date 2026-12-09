export let LBY;

export const LINES = [
  {
    id: 'suk',
    name: 'BTS สายสุขุมวิท',
    sys: 'BTS',
    c: '#6aab2a',
    st: 'N24|Khu Khot|คูคต;N23|Yaek Kor Por Aor|แยก คปอ.;N22|RTAF Museum|พิพิธภัณฑ์กองทัพอากาศ;N21|Bhumibol Adulyadej Hospital|โรงพยาบาลภูมิพลอดุลยเดช;N20|Saphan Mai|สะพานใหม่;N19|Sai Yud|สายหยุด;N18|Phahon Yothin 59|พหลโยธิน 59;N17|Wat Phra Sri Mahathat|วัดพระศรีมหาธาตุ;N16|11th Infantry Regiment|กรมทหารราบที่ 11;N15|Bang Bua|บางบัว;N14|Royal Forest Dept.|กรมป่าไม้;N13|Kasetsart University|มหาวิทยาลัยเกษตรศาสตร์;N12|Sena Nikhom|เสนานิคม;N11|Ratchayothin|รัชโยธิน;N10|Phahon Yothin 24|พหลโยธิน 24;N9|Ha Yaek Lat Phrao|ห้าแยกลาดพร้าว;N8|Mo Chit|หมอชิต;N7|Saphan Khwai|สะพานควาย;N5|Ari|อารีย์;N4|Sanam Pao|สนามเป้า;N3|Victory Monument|อนุสาวรีย์ชัยสมรภูมิ;N2|Phaya Thai|พญาไท;N1|Ratchathewi|ราชเทวี;CEN|Siam|สยาม;E1|Chit Lom|ชิดลม;E2|Phloen Chit|เพลินจิต;E3|Nana|นานา;E4|Asok|อโศก;E5|Phrom Phong|พร้อมพงษ์;E6|Thong Lo|ทองหล่อ;E7|Ekkamai|เอกมัย;E8|Phra Khanong|พระโขนง;E9|On Nut|อ่อนนุช;E10|Bang Chak|บางจาก;E11|Punnawithi|ปุณณวิถี;E12|Udom Suk|อุดมสุข;E13|Bang Na|บางนา;E14|Bearing|แบริ่ง;E15|Samrong|สำโรง;E16|Pu Chao|ปู่เจ้า;E17|Chang Erawan|ช้างเอราวัณ;E18|Royal Thai Naval Academy|โรงเรียนนายเรือ;E19|Pak Nam|ปากน้ำ;E20|Srinagarindra|ศรีนครินทร์;E21|Phraek Sa|แพรกษา;E22|Sai Luat|สายลวด;E23|Kheha|เคหะฯ',
  },
  {
    id: 'sil',
    name: 'BTS สายสีลม',
    sys: 'BTS',
    c: '#00704a',
    st: 'W1|National Stadium|สนามกีฬาแห่งชาติ;CEN|Siam|สยาม;S1|Ratchadamri|ราชดำริ;S2|Sala Daeng|ศาลาแดง;S3|Chong Nonsi|ช่องนนทรี;S4|Saint Louis|เซนต์หลุยส์;S5|Surasak|สุรศักดิ์;S6|Saphan Taksin|สะพานตากสิน;S7|Krung Thon Buri|กรุงธนบุรี;S8|Wongwian Yai|วงเวียนใหญ่;S9|Pho Nimit|โพธิ์นิมิตร;S10|Talat Phlu|ตลาดพลู;S11|Wutthakat|วุฒากาศ;S12|Bang Wa|บางหว้า',
  },
  {
    id: 'gold',
    name: 'สายสีทอง',
    sys: 'BTS',
    c: '#b8901c',
    st: 'G1|Krung Thon Buri|กรุงธนบุรี;G2|Charoen Nakhon|เจริญนคร;G3|Khlong San|คลองสาน',
  },
  {
    id: 'blue',
    name: 'MRT สายสีน้ำเงิน',
    sys: 'MRT',
    c: '#1f4ea3',
    st: 'BL01|Tha Phra|ท่าพระ;BL02|Charan 13|จรัญฯ 13;BL03|Fai Chai|ไฟฉาย;BL04|Bang Khun Non|บางขุนนนท์;BL05|Bang Yi Khan|บางยี่ขัน;BL06|Sirindhorn|สิรินธร;BL07|Bang Phlat|บางพลัด;BL08|Bang O|บางอ้อ;BL09|Bang Pho|บางโพ;BL10|Tao Poon|เตาปูน;BL11|Bang Sue|บางซื่อ;BL12|Kamphaeng Phet|กำแพงเพชร;BL13|Chatuchak Park|สวนจตุจักร;BL14|Phahon Yothin|พหลโยธิน;BL15|Lat Phrao|ลาดพร้าว;BL16|Ratchadaphisek|รัชดาภิเษก;BL17|Sutthisan|สุทธิสาร;BL18|Huai Khwang|ห้วยขวาง;BL19|Thailand Cultural Centre|ศูนย์วัฒนธรรมแห่งประเทศไทย;BL20|Phra Ram 9|พระราม 9;BL21|Phetchaburi|เพชรบุรี;BL22|Sukhumvit|สุขุมวิท;BL23|Queen Sirikit Nat. Convention Centre|ศูนย์การประชุมแห่งชาติสิริกิติ์;BL24|Khlong Toei|คลองเตย;BL25|Lumphini|ลุมพินี;BL26|Si Lom|สีลม;BL27|Sam Yan|สามย่าน;BL28|Hua Lamphong|หัวลำโพง;BL29|Wat Mangkon|วัดมังกร;BL30|Sam Yot|สามยอด;BL31|Sanam Chai|สนามไชย;BL32|Itsaraphap|อิสรภาพ;BL33|Bang Phai|บางไผ่;BL34|Bang Wa|บางหว้า;BL35|Phetkasem 48|เพชรเกษม 48;BL36|Phasi Charoen|ภาษีเจริญ;BL37|Bang Khae|บางแค;BL38|Lak Song|หลักสอง',
  },
  {
    id: 'purple',
    name: 'MRT สายสีม่วง',
    sys: 'MRT',
    c: '#6b2c91',
    st: 'PP01|Khlong Bang Phai|คลองบางไผ่;PP02|Talad Bang Yai|ตลาดบางใหญ่;PP03|Sam Yaek Bang Yai|สามแยกบางใหญ่;PP04|Bang Phlu|บางพลู;PP05|Bang Rak Yai|บางรักใหญ่;PP06|Bang Rak Noi Tha It|บางรักน้อยท่าอิฐ;PP07|Sai Ma|ไทรม้า;PP08|Phra Nang Klao Bridge|สะพานพระนั่งเกล้า;PP09|Yaek Nonthaburi 1|แยกนนทบุรี 1;PP10|Bang Krasor|บางกระสอ;PP11|Nonthaburi Civic Center|ศูนย์ราชการนนทบุรี;PP12|Ministry of Public Health|กระทรวงสาธารณสุข;PP13|Yaek Tiwanon|แยกติวานนท์;PP14|Wong Sawang|วงศ์สว่าง;PP15|Bang Son|บางซ่อน;PP16|Tao Poon|เตาปูน',
  },
  {
    id: 'yellow',
    name: 'MRT สายสีเหลือง',
    sys: 'MRT',
    c: '#e0b100',
    st: 'YL01|Lat Phrao|ลาดพร้าว;YL02|Phawana|ภาวนา;YL03|Chok Chai 4|โชคชัย 4;YL04|Lat Phrao 71|ลาดพร้าว 71;YL05|Lat Phrao 83|ลาดพร้าว 83;YL06|Mahat Thai|มหาดไทย;YL07|Lat Phrao 101|ลาดพร้าว 101;YL08|Bang Kapi|บางกะปิ;YL09|Yaek Lam Sali|แยกลำสาลี;YL10|Si Kritha|ศรีกรีฑา;YL11|Hua Mak|หัวหมาก;YL12|Kalantan|กลันตัน;YL13|Si Nut|ศรีนุช;YL14|Srinagarindra 38|ศรีนครินทร์ 38;YL15|Suan Luang Rama IX|สวนหลวง ร.9;YL16|Si Udom|ศรีอุดม;YL17|Si Iam|ศรีเอี่ยม;YL18|Si La Salle|ศรีลาซาล;YL19|Si Bearing|ศรีแบริ่ง;YL20|Si Dan|ศรีด่าน;YL21|Si Thepha|ศรีเทพา;YL22|Thipphawan|ทิพวัล;YL23|Samrong|สำโรง',
  },
  {
    id: 'pink',
    name: 'MRT สายสีชมพู',
    sys: 'MRT',
    c: '#e2508f',
    st: 'PK01|Nonthaburi Civic Center|ศูนย์ราชการนนทบุรี;PK02|Khae Rai|แคราย;PK03|Sanambin Nam|สนามบินน้ำ;PK04|Samakkhi|สามัคคี;PK05|Royal Irrigation Dept.|กรมชลประทาน;PK06|Yaek Pak Kret|แยกปากเกร็ด;PK07|Pak Kret Bypass|เลี่ยงเมืองปากเกร็ด;PK08|Chaeng Watthana-Pak Kret 28|แจ้งวัฒนะ-ปากเกร็ด 28;PK09|Si Rat|ศรีรัช;PK10|Muang Thong Thani|เมืองทองธานี;PK11|Chaeng Watthana 14|แจ้งวัฒนะ 14;PK12|Government Complex|ศูนย์ราชการเฉลิมพระเกียรติ;PK13|National Telecom|โทรคมนาคมแห่งชาติ;PK14|Lak Si|หลักสี่;PK15|Rajabhat Phranakhon|ราชภัฏพระนคร;PK16|Wat Phra Sri Mahathat|วัดพระศรีมหาธาตุ;PK17|Ram Inthra 3|รามอินทรา 3;PK18|Lat Pla Khao|ลาดปลาเค้า;PK19|Ram Inthra Km.4|รามอินทรา กม.4;PK20|Maiyalap|มัยลาภ;PK21|Vacharaphol|วัชรพล;PK22|Ram Inthra Km.6|รามอินทรา กม.6;PK23|Khu Bon|คู้บอน;PK24|Ram Inthra Km.9|รามอินทรา กม.9;PK25|Outer Ring Road-Ram Inthra|วงแหวนรามอินทรา;PK26|Nopparat|นพรัตน์;PK27|Bang Chan|บางชัน;PK28|Setthabutbamphen|เศรษฐบุตรบำเพ็ญ;PK29|Min Buri Market|ตลาดมีนบุรี;PK30|Min Buri|มีนบุรี',
  },
  {
    id: 'arl',
    name: 'แอร์พอร์ต เรล ลิงก์',
    sys: 'ARL',
    c: '#9b1b30',
    st: 'A8|Phaya Thai|พญาไท;A7|Ratchaprarop|ราชปรารภ;A6|Makkasan|มักกะสัน;A5|Ramkhamhaeng|รามคำแหง;A4|Hua Mak|หัวหมาก;A3|Ban Thap Chang|บ้านทับช้าง;A2|Lat Krabang|ลาดกระบัง;A1|Suvarnabhumi|สุวรรณภูมิ',
  },
  {
    id: 'rn',
    name: 'สายสีแดงเข้ม',
    sys: 'SRT',
    c: '#c8102e',
    st: 'RN01|Krung Thep Aphiwat|กรุงเทพอภิวัฒน์;RN02|Chatuchak|จตุจักร;RN03|Wat Samian Nari|วัดเสมียนนารี;RN04|Bang Khen|บางเขน;RN05|Thung Song Hong|ทุ่งสองห้อง;RN06|Lak Si|หลักสี่;RN07|Kan Kheha|การเคหะ;RN08|Don Mueang|ดอนเมือง;RN09|Lak Hok|หลักหก;RN10|Rangsit|รังสิต',
  },
  {
    id: 'rw',
    name: 'สายสีแดงอ่อน',
    sys: 'SRT',
    c: '#d9534f',
    st: 'RW01|Krung Thep Aphiwat|กรุงเทพอภิวัฒน์;RW02|Bang Son|บางซ่อน;RW05|Bang Bamru|บางบำหรุ;RW06|Taling Chan|ตลิ่งชัน',
  },
];
export const ANCH = {
  suk: {
    0: [700, 60],
    4: [600, 120],
    7: [590, 200],
    16: [580, 400],
    21: [580, 560],
    23: [580, 640],
    27: [700, 640],
    29: [760, 680],
    32: [820, 740],
    38: [850, 900],
    46: [870, 1070],
  },
  sil: {
    0: [530, 640],
    1: [580, 640],
    2: [600, 680],
    3: [620, 720],
    4: [600, 760],
    7: [520, 820],
    8: [480, 820],
    9: [440, 820],
    13: [300, 820],
  },
  gold: { 0: [480, 820], 2: [505, 885] },
  blue: {
    0: [360, 780],
    1: [360, 740],
    5: [370, 600],
    8: [400, 470],
    9: [430, 420],
    10: [500, 410],
    12: [580, 400],
    14: [640, 370],
    15: [660, 410],
    17: [680, 490],
    19: [690, 560],
    21: [700, 640],
    22: [690, 690],
    24: [650, 720],
    25: [620, 720],
    27: [520, 735],
    30: [440, 745],
    31: [410, 775],
    32: [330, 790],
    33: [300, 820],
    37: [140, 820],
  },
  purple: { 0: [60, 330], 2: [120, 380], 10: [320, 380], 13: [380, 400], 15: [430, 420] },
  pink: {
    0: [320, 380],
    2: [300, 330],
    5: [310, 260],
    8: [380, 250],
    13: [520, 240],
    15: [590, 200],
    22: [760, 210],
    25: [850, 260],
    29: [930, 420],
  },
  yellow: { 0: [640, 370], 7: [820, 420], 9: [880, 480], 10: [900, 560], 20: [910, 840], 22: [850, 900] },
  arl: { 0: [580, 560], 2: [700, 590], 4: [900, 560], 7: [990, 620] },
  rn: { 0: [500, 410], 5: [520, 240], 7: [530, 150], 9: [540, 40] },
  rw: { 0: [500, 410], 1: [405, 410], 2: [330, 470], 3: [240, 520] },
};
export const MISSIONS = [
  'สั่งเมนูที่ร้านแนะนำที่สุด ห้ามเลือกเอง',
  'ต้องเป็นร้านที่ไม่เคยกินมาก่อน',
  'ถามคนในพื้นที่ 1 คนว่าร้านไหนเด็ด แล้วไปตามนั้น',
  'เดินจากสถานีไม่เกิน 10 นาที',
  'ต้องมีของหวานปิดท้าย 1 อย่าง',
  'ห้ามกินร้านที่มีสาขาในห้าง',
  'กินให้ครบ 3 ร้านในงบที่ได้',
  'เลือกร้านที่คิวยาวที่สุดที่เห็น',
  'สั่งเมนูที่อ่านชื่อแล้วไม่รู้ว่าคืออะไร',
  'ต้องมีเมนูเผ็ดระดับสูงสุดของร้าน',
  'ปิดตาจิ้มเมนู 1 อย่าง',
  'หาร้านริมทางที่ขายมานานกว่า 10 ปี',
  'เครื่องดื่มต้องเป็นของท้องถิ่น ห้ามน้ำอัดลม',
  'ให้คะแนนแบบปิดตาชิมก่อนดูราคา',
  'ใช้ทางออกที่เลขสุ่มได้จากเต๋าลูกแรก',
  'รีวิวต้องจบภายใน 60 วินาทีในคลิป',
];
export const BUDGETS = [50, 80, 100, 150, 200, 300];
export const TAGS = [
  'อร่อยมาก',
  'คุ้มราคา',
  'ต้องกลับมาซ้ำ',
  'ร้านลับ',
  'คิวยาว',
  'ร้านดั้งเดิม',
  'เผ็ดจัด',
  'ของหวาน',
  'นั่งสบาย',
  'เดินไกล',
];
export const COLS = ['#ffe769', '#ffb3c7', '#a9dcff', '#b9f0a8', '#ffc98a'];
export const CHARS = [
  { n: 'หมูกรอบ', c: '#ef6a3a' },
  { n: 'ชาไทย', c: '#e08a2e' },
  { n: 'มัทฉะ', c: '#4f9a4a' },
  { n: 'บลูเบอร์รี', c: '#4a63c9' },
];

export function init() {
  LINES.forEach((l) => {
    l.s = l.st.split(';').map((x) => {
      const [c, e, t] = x.split('|');
      return { c, e, t };
    });
  });
  LINES.forEach((l) => {
    const a = ANCH[l.id],
      ks = Object.keys(a)
        .map(Number)
        .sort((x, y) => x - y);
    for (let k = 0; k < ks.length - 1; k++) {
      const i0 = ks[k],
        i1 = ks[k + 1],
        [x0, y0] = a[i0],
        [x1, y1] = a[i1];
      for (let i = i0; i <= i1; i++) {
        const f = (i - i0) / (i1 - i0);
        l.s[i].x = Math.round(x0 + (x1 - x0) * f);
        l.s[i].y = Math.round(y0 + (y1 - y0) * f);
      }
    }
  });
  LBY = Object.fromEntries(LINES.map((l) => [l.id, l]));
}
