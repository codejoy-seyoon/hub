// 공통 상단 바는 Hub 빌드와 로컬 Hub 미리보기에서만 사용한다.
// 동일 저장소를 쓰는 독립 스토어와 이벤트는 각자의 메뉴를 유지한다.
export function isHubSite(){
  return process.env.NEXT_PUBLIC_STORE_BASE!=='' &&
    (process.env.BNI_HUB_APP==='1'||process.env.NODE_ENV==='development');
}
