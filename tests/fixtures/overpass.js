// ผลลัพธ์ Overpass จำลอง: สถานีชิดลม + ร้านอาหารรอบ ๆ
export const STATIONS = {
  elements: [
    {
      type: 'node',
      id: 1,
      lat: 13.7441,
      lon: 100.543,
      tags: { railway: 'station', name: 'ชิดลม', 'name:en': 'Chit Lom', network: 'BTS' },
    },
  ],
};
export const FOOD = {
  elements: [
    { type: 'node', id: 101, lat: 13.745, lon: 100.542, tags: { amenity: 'restaurant', name: 'ข้าวมันไก่ประตูน้ำ' } },
    { type: 'node', id: 102, lat: 13.7432, lon: 100.5445, tags: { amenity: 'cafe', name: 'กาแฟชิดลม' } },
    {
      type: 'way',
      id: 103,
      center: { lat: 13.746, lon: 100.541 },
      tags: { amenity: 'food_court', name: 'ฟู้ดคอร์ทเซ็นทรัล' },
    },
  ],
};
