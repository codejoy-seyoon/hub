// 지역별 외부 캘린더가 확정되면 해당 href만 교체한다.
export const regionCalendars = [
  {key:'mapo', name:'마포', chapter:'마포 챕터', href:'/training/schedule?region=mapo'},
  {key:'yeongdeungpo', name:'영등포', chapter:'영등포 챕터', href:'/training/schedule?region=yeongdeungpo'},
  {key:'seocho', name:'서초', chapter:'서초 챕터', href:'/training/schedule?region=seocho'},
  {key:'suwon1', name:'수원1', chapter:'수원1 챕터', href:'/training/schedule?region=suwon1'},
] as const;
