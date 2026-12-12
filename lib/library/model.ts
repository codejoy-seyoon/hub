export type Space = 'hq' | 'region' | 'members';
export type Block = { id: string; type: 'text' | 'heading' | 'check'; text: string; checked?: boolean };
export type Attachment = { id: string; name: string; type: string; size: number; blob?: Blob };
export type Comment = { id: string; text: string; createdAt: string };
export type LibraryPost = {
  id: string; title: string; channel: string; author: string; updatedAt: string;
  mine?: boolean; revision?: number;
  blocks: Block[]; attachments: Attachment[]; tags: string[];
  pinned: boolean; example: boolean; draft: boolean; comments: Comment[];
};
export type LibraryState = { version: 1; posts: LibraryPost[]; saved: string[] };
export type Channel = { id: string; name: string; space: Space; audience: string; leadership?: boolean };

export const spaces: Record<Space, { name: string; icon: string; description: string }> = {
  hq: { name: '본사 공식 자료', icon: 'verified', description: '활동의 기준이 되는 매뉴얼과 교육자료를 만나보세요.' },
  region: { name: '지역별 자료실', icon: 'location_on', description: '우리 지역의 경험과 기록을 차곡차곡 쌓아갑니다.' },
  members: { name: '멤버 나눔터', icon: 'groups', description: '직접 써본 자료와 경험이 다른 멤버의 다음 걸음이 됩니다.' },
};
export const channels: Channel[] = [
  { id: 'common', name: '공통 자료', space: 'hq', audience: '전체 멤버' },
  { id: 'leadership', name: '의장단 자료', space: 'hq', audience: '의장단' },
  { id: 'ntt', name: 'NTT 자료', space: 'hq', audience: 'NTT' },
  { id: 'dna', name: 'DnA 자료', space: 'hq', audience: 'DnA' },
  { id: 'gst', name: '지역 책임자·GST 자료', space: 'hq', audience: '지역 책임자/GST' },
  { id: 'operations', name: '본부 운영 자료', space: 'hq', audience: '어드민/NST' },
  ...[
    ['membership', '멤버십 위원회'], ['door', '도어퍼슨'], ['education', '교육 코디네이터'],
    ['growth', '성장 코디네이터'], ['mentoring', '멘토링 코디네이터'], ['visitor', '비지터 호스트'],
    ['event', '이벤트 코디네이터'], ['pr', 'PR 코디네이터'],
  ].map(([id, name]) => ({ id, name: `${name} 자료`, space: 'hq' as const, audience: name, leadership: true })),
  ...['서울', '경기', '인천', '대전', '대구', '부산', '경남'].map((name, i) => ({ id: `region-${i}`, name, space: 'region' as const, audience: `${name} 지역 멤버` })),
  { id: 'templates', name: '함께 쓰는 양식', space: 'members', audience: '전체 멤버' },
  { id: 'experience', name: '경험과 운영 팁', space: 'members', audience: '전체 멤버' },
  { id: 'questions', name: '묻고 답하기', space: 'members', audience: '전체 멤버' },
];
export const channelById = (id: string) => channels.find(channel => channel.id === id);
// 임원과 별도 담당자의 자료는 구분한다. 새 본사 채널도 명시적으로 공개하기 전에는 잠근다.
export function libraryAudience(channel:Channel) {
  if (channel.space!=='hq'||channel.id==='common') return 'member';
  if (channel.id==='leadership'||channel.leadership) return 'executive';
  return 'staff';
}
export function canViewChannel(channel:Channel, verifiedChannel?:string) {
  const audience=libraryAudience(channel);
  return audience==='member'||(audience==='executive'&&verifiedChannel===channel.id);
}
export const labelFor = (id: string) => channelById(id)?.name || '자료실';
export function filterPosts(posts: LibraryPost[], filter: string, query: string, saved: string[], source: string) {
  const terms = query.trim().toLocaleLowerCase('ko').split(/\s+/).filter(Boolean);
  return posts.filter(post => {
    const channel = channelById(post.channel);
    if (!channel) return false;
    if (filter === 'saved' && !saved.includes(post.id)) return false;
    if (filter === 'drafts' ? !post.draft : post.draft) return false;
    if (filter === 'mine' && !post.mine) return false;
    if (!['all', 'saved', 'drafts', 'mine'].includes(filter) && channel.space !== filter && post.channel !== filter) return false;
    if (source !== 'all' && channel.space !== source) return false;
    const text = [post.title, ...post.tags, ...post.blocks.map(block => block.text), channel.name, spaces[channel.space].name].join(' ').toLocaleLowerCase('ko');
    return terms.every(term => text.includes(term));
  }).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
}
export function postError(post: LibraryPost): string | null {
  if (!post.title.trim()) return '자료 제목을 입력해 주세요.';
  if (post.title.length > 160) return '제목은 160자 이내로 입력해 주세요.';
  if (!channelById(post.channel)) return '자료를 올릴 공간을 선택해 주세요.';
  if (post.blocks.length > 80) return '한 자료에는 블록을 80개까지 넣을 수 있어요.';
  if (post.blocks.some(block => block.text.length > 30000)) return '한 블록은 30,000자 이내로 나누어 작성해 주세요.';
  if (post.attachments.length > 5 || post.attachments.some(file => file.size > 20 * 1024 * 1024)) return '첨부는 파일당 20MB, 자료당 5개까지 가능합니다.';
  return null;
}
export function isLibraryState(value: unknown): value is LibraryState {
  if (!value || typeof value !== 'object') return false;
  const state = value as LibraryState;
  return state.version === 1 && Array.isArray(state.saved) && state.saved.every(id => typeof id === 'string') &&
    Array.isArray(state.posts) && state.posts.every(post => post && typeof post === 'object' && typeof post.id === 'string' && typeof post.title === 'string' &&
      typeof post.channel === 'string' && !!channelById(post.channel) && typeof post.author === 'string' && typeof post.updatedAt === 'string' && Number.isFinite(Date.parse(post.updatedAt)) &&
      typeof post.pinned === 'boolean' && typeof post.example === 'boolean' && typeof post.draft === 'boolean' &&
      Array.isArray(post.tags) && post.tags.every(tag => typeof tag === 'string') &&
      Array.isArray(post.blocks) && post.blocks.every(block => block && typeof block.id === 'string' && ['text', 'heading', 'check'].includes(block.type) && typeof block.text === 'string') &&
      Array.isArray(post.comments) && post.comments.every(comment => comment && typeof comment.id === 'string' && typeof comment.text === 'string' && typeof comment.createdAt === 'string' && Number.isFinite(Date.parse(comment.createdAt))) &&
      Array.isArray(post.attachments) && post.attachments.every(file => file && typeof file.id === 'string' && typeof file.name === 'string' && typeof file.type === 'string' && typeof file.size === 'number' && file.blob instanceof Blob && file.size === file.blob.size));
}

export function seedState(): LibraryState {
  const entries = [
    ['welcome', 'common', '자료실에서 필요한 자료를 찾는 방법', '본사 자료 예시', ['이용 안내', '처음 시작'], 'BNI 코리아 자료실에 오신 것을 환영합니다.\n본사 공식 자료, 지역별 기록, 멤버가 공유한 경험을 한곳에서 찾아보세요.'],
    ['meeting', 'common', '원투원 미팅 준비 체크리스트', '본사 자료 예시', ['양식', '원투원'], '만남 전에 서로에게 어떤 도움을 줄 수 있을지 정리해 보세요.\n아래 항목은 화면 검토를 위해 작성한 예시입니다.'],
    ['mentor', 'mentoring', '새 멤버의 첫 한 달을 함께하는 방법', '본사 자료 예시', ['온보딩', '멘토링'], '첫 미팅 준비부터 다음 활동까지, 멘토와 새 멤버가 함께 살펴보는 안내의 예시입니다.'],
    ['trainer', 'ntt', '트레이닝 진행 자료 모음', '본사 자료 예시', ['교육', '진행'], '교육 준비와 진행에 필요한 자료를 모아 두는 페이지의 예시입니다. 실제 교육자료는 이관 후 연결합니다.'],
    ['seoul', 'region-0', '서울 지역 운영 기록', '지역 자료 예시', ['지역 운영', '아카이브'], '지역에서 진행한 교육과 모임의 자료를 모아두는 공간입니다.\n이 페이지의 내용은 실제 운영 기록이 아닌 화면 예시입니다.'],
    ['busan', 'region-5', '지역 모임 준비 노트', '지역 자료 예시', ['모임', '운영 팁'], '모임을 준비하며 함께 확인할 내용을 기록해 보세요.\n지역 담당자가 자료를 정리하고 멤버와 나누는 화면의 예시입니다.'],
    ['share', 'templates', '소개할 때 꺼내 쓰는 한 장의 메모', '멤버 공유 예시', ['소개', '양식'], '내가 찾는 연결, 제공할 수 있는 도움, 다음 행동을 한 장으로 정리하는 자료의 예시입니다.'],
    ['tips', 'experience', '첫 원투원 전에 준비하면 좋은 질문', '멤버 공유 예시', ['원투원', '경험'], '어떤 고객을 만나고 싶은지, 어떤 도움이 필요한지 서로 묻는 것으로 대화를 시작해 보세요.\n멤버 경험 공유 화면을 위한 예시 글입니다.'],
  ];
  return { version: 1, saved: [], posts: entries.map((entry, index) => {
    const [id, channel, title, author, tags, body] = entry as [string, string, string, string, string[], string];
    const blocks: Block[] = [{ id: `${id}-body`, type: 'text', text: body }];
    if (id === 'meeting') blocks.push({ id: 'meeting-h', type: 'heading', text: '미팅 전 함께 확인해요' }, ...['서로의 사업과 관심 분야 살펴보기', '내가 제공할 수 있는 도움 정리하기', '다음 만남에서 할 일 기록하기'].map((text, i) => ({ id: `meeting-${i}`, type: 'check' as const, text, checked: false })));
    return { id, channel, title, author, tags, blocks, attachments: [], updatedAt: `2026-12-10T0${9 - index}:00:00.000Z`, pinned: index < 2, example: true, draft: false, comments: [] };
  }) };
}
