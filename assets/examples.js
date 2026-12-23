// 자동 생성 파일: demo/scripts/build_examples.py
window.GOLD_EXAMPLES = {
 "rows": [
  {
   "image_id": "3211_006",
   "object_id": "01",
   "oiics_code": "3211",
   "label_en": "Excavators",
   "label_ko": "굴착기",
   "image_type": "Level2",
   "original_path": "3211/original/3211_006.jpg",
   "mask_path": "3211/masks/3211_006_01_mask.png",
   "rgba_path": "3211/rgba/3211_006_01_rgba.png",
   "image_width": 1408,
   "image_height": 768,
   "bbox_x": 342,
   "bbox_y": 36,
   "bbox_width": 879,
   "bbox_height": 632,
   "square_x": 342,
   "square_y": -88,
   "square_size": 879,
   "padding_required": "true",
   "mask_area": 159353,
   "occluded": "",
   "truncated": "false",
   "annotation_status": "VALID",
   "note": "occluded는 연구진 확인 필요"
  },
  {
   "image_id": "3211_034",
   "object_id": "01",
   "oiics_code": "3211",
   "label_en": "Excavators",
   "label_ko": "굴착기",
   "image_type": "Level3",
   "original_path": "3211/original/3211_034.jpg",
   "mask_path": "3211/masks/3211_034_01_mask.png",
   "rgba_path": "3211/rgba/3211_034_01_rgba.png",
   "image_width": 2048,
   "image_height": 1770,
   "bbox_x": 1384,
   "bbox_y": 764,
   "bbox_width": 530,
   "bbox_height": 216,
   "square_x": 1384,
   "square_y": 607,
   "square_size": 530,
   "padding_required": "false",
   "mask_area": 49510,
   "occluded": "true",
   "truncated": "false",
   "annotation_status": "VALID",
   "note": "울타리에 가려진 하부는 제외하고 보이는 영역만 마스킹"
  }
 ],
 "checks": [
  "마스크: 8-bit 단일 채널, 0과 255만 사용",
  "RGBA Alpha 채널이 마스크와 일치",
  "RGBA와 마스크의 해상도 일치"
 ]
};
