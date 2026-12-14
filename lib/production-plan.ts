import type { GeneratedPlan, ProductInput } from './plan-types';
import { freshConcepts, jimengLearning } from './fresh-concepts.ts';

export const productionRules = [
  '无口播优先：真实画面 + 前3秒字幕；口播单独选择。',
  '只保留一颗痣；位置、形状、大小固定，不再写小黑点。',
  '产品默认高3厘米的小玻璃瓶，以你的产品参考图为准。',
  '每镜一个动作，固定构图可微微手持晃动；字幕和BGM在剪映添加。',
  '新故事按情境和核心动作去重；候选耗尽就停止，不循环发旧脚本。',
  '同一人物贯穿；后续三个阶段分别换适合场景的服装和发型。',
  '旧照、状态变化用获授权的真实素材；AI图片不能充当疗效证明。',
  '这里生成方案和生图提示词，不会自动调用GPT生图或即梦视频。',
];

const scenes = [
  { id: 'female_mother', gender: 'female', scene: '白天冷色调居家梳妆台', person: '38岁中国妈妈，普通真实长相', action: '对镜整理衣领，目光短暂停在痣的位置', hooks: ['都当妈了，还跟这点事较劲？', '当了妈妈，也想认真照顾自己。', '今天，我想听一次自己的。'], line: '都当妈了，也还是会在意啊。', close: '想了解的，先看看产品说明。' },
  { id: 'female_makeup', gender: 'female', scene: '白天冷色调居家梳妆台', person: '28岁中国女性，普通耐看长相', action: '拿起粉扑，在镜前停顿一下', hooks: ['又卡在化妆这一步了。', '别人补口红，我还在纠结遮瑕。', '底妆越想轻薄，越在意这颗痣。'], line: '化妆到这里，我总要停一下。', close: '在意遮瑕的，可以先了解一下。' },
  { id: 'female_date', gender: 'female', scene: '河边露天咖啡座，白天自然光，约会男伴虚化在侧后方', person: '26岁中国女性，漫画刘海，普通真实长相', action: '风轻轻吹开刘海，女生下意识用手挡住额头，表情娇羞而非疼痛', hooks: ['偏偏这时候，风来了。', '今天的刘海，怎么不听话了。', '风一吹，我又下意识挡住了。'], line: '啊……偏偏这时候起风。', close: '先了解清楚，再决定适不适合。' },
  { id: 'female_family', gender: 'female', scene: '普通家庭客厅，家人在画外准备拍照', person: '40岁中国妈妈，温和普通长相', action: '面对画外手机，下意识轻轻侧脸', hooks: ['不是不想拍，是又想换个角度。', '轮到我入镜，怎么又犹豫了。', '合照前，我又偷偷侧了脸。'], line: '等一下，我又想换个角度了。', close: '同样在意的，可以看看详情。' },
  { id: 'female_mask', gender: 'female', scene: '居家玄关镜前', person: '32岁中国女性，自然肤质', action: '摘下口罩，安静看一眼镜子', hooks: ['口罩摘了，这个习惯还在。', '回到家，我又先看了这里。', '明明没人看，我却先在意了。'], line: '每次摘口罩，我都会先看这里。', close: '先看说明，别急着跟风。' },
  { id: 'male_shave', gender: 'male', scene: '白天普通卫生间', person: '35岁中国男性，普通长相，短发', action: '拿着刀片刮胡刀，在痣旁停住，刀片不触碰痣', hooks: ['每次刮胡子，都得绕开它。', '又到这个要慢下来的地方。', '刮胡子最小心的，就是这里。'], line: '每次到这里，我都得慢一点。', close: '有同样困扰的，先了解一下。' },
  { id: 'male_photo', gender: 'male', scene: '自助证件照机前', person: '29岁中国男性，普通真实长相', action: '坐在镜头前，下意识轻轻偏脸', hooks: ['拍证件照，怎么又想偏头了。', '镜头让我坐正，我却想换角度。', '轮到正脸照，我又犹豫了。'], line: '一拍正脸，我就想换个角度。', close: '看清说明，再决定。' },
  { id: 'male_mask', gender: 'male', scene: '居家玄关镜前', person: '42岁中国男性，自然皮肤纹理', action: '摘下口罩后看向镜子，保持自然表情', hooks: ['摘了口罩，还是先看这里。', '这颗痣，我比别人更在意。', '没人在看，我却又注意到了。'], line: '可能别人没注意，我自己倒挺在意。', close: '想了解的，看看产品详情。' },
];

function hash(value: string) {
  let n = 2166136261;
  for (const c of value) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n >>> 0;
}
function ref(value?: string) {
  return value?.trim() ? `@${value.trim().replace(/^@+/, '')}` : '';
}

export class IdeasExhaustedError extends Error {
  constructor() { super('当前条件下的新故事已用完，未返回重复脚本。请扩大开头方向、减少批量数量，或让助手补充新的故事库。'); }
}
export function normalizeHook(text: string) { return text.normalize('NFKC').replace(/[\p{P}\p{Z}\s]/gu, '').toLowerCase(); }
export function generatePlan(input: ProductInput, id: string, createdAt: number, previousDirection?: string, usedHooks: string[] = [], usedConcepts: string[] = []): GeneratedPlan {
  const seed = hash(id);
  const silent = input.outputMode !== 'single';
  const total = [12, 15, 20].includes(parseInt(input.duration)) ? parseInt(input.duration) : 15;
  const gender = input.genderPreference === 'male' || input.genderPreference === 'female' ? input.genderPreference : input.audience.includes('女') && !input.audience.includes('男') ? 'female' : input.audience.includes('男') && !input.audience.includes('女') ? 'male' : 'auto';
  const oldDirection = scenes.find(s => s.id === input.directionPreference);
  const group = oldDirection ? (oldDirection.id.includes('photo') || oldDirection.id.includes('family') || oldDirection.id.includes('date') ? 'social' : oldDirection.id.includes('makeup') ? 'dressing' : 'everyday') : input.directionPreference;
  const used = new Set([...usedHooks, previousDirection || '', ...(input.excludedHooks || '').split('\n')].map(normalizeHook));
  const candidates = freshConcepts.filter(c => (!group || group === 'auto' || c[1] === group) && !usedConcepts.includes(c[0]) && !used.has(normalizeHook(input.customHook?.trim() || c[4])));
  if (!candidates.length) throw new IdeasExhaustedError();
  const concept = candidates[seed % candidates.length];
  const selectedGender = gender === 'auto' ? (seed % 2 ? 'female' : 'male') : gender;
  const s = { id: concept[0] as string, gender: selectedGender, scene: concept[2], person: selectedGender === 'female' ? `${[28, 36, 42][seed % 3]}岁中国女性，普通真实长相` : `${[29, 37, 45][seed % 3]}岁中国男性，普通真实长相`, action: concept[3], hooks: [concept[4]], line: concept[5], close: ['有同样在意的，可以先看看说明。', '先了解清楚，再决定要不要用。', '适不适合自己，先看产品详情。'][seed % 3] };
  const hook = concept[4];
  const opening = input.customHook?.trim() || hook;
  const location = s.id === 'female_date' ? '眉毛上方一点点（刘海可遮住）' : input.moleLocation || '嘴角旁';
  const person = `${s.person}；${ref(input.personReference) || '先生成一张人物定妆图，所有后续镜头引用该图'}；脸上仅一颗中大号不规则痣，位于${location}，不夸张放大${input.moleReference ? `；痣的位置形态锁定参考${ref(input.moleReference)}` : ''}`;
  const product = `${input.productName}，高约${input.productHeight || '3'}厘米，${ref(input.productReference) || '使用你上传的产品图'}，小玻璃瓶、银色封口、透明盖；展示镜头盖子闭合，真实使用素材按其实际开盖状态保持连续；包装文字与外形按原图，不自行补字`;
  const woman = s.gender === 'female';
  const styling = woman ? ['米色居家服、低马尾', '浅蓝居家服、低丸子头', '浅色外出衬衫、自然半扎发'] : ['浅灰居家T恤、自然短发', '深蓝居家衬衫、侧梳短发', '白色外出衬衫、向后整理短发'];
  const bounds = total === 12 ? [0, 3, 5, 7, 8, 10, 12] : total === 20 ? [0, 3, 6, 10, 13, 17, 20] : [0, 3, 5, 8, 10, 12, 15];
  const actions = [
    `${s.scene}。${s.action}。`,
    `${['居家梳妆台，仅手和产品入镜，手持', '卧室桌面，手把产品从桌边拿起展示：', '家中日用品架前，手把产品放在干净桌面：'][seed % 3]}${product}。`,
    '使用演示素材位：仅插入符合产品说明、已核实的真实使用镜头，产品容器不入镜；未提供时用阅读产品说明的镜头，不自动生成点痣操作。',
    `卧室镜前，换${styling[0]}，轻微侧头观察；状态参考${ref(input.scabReference) || '待补充获授权的真实阶段记录'}，不虚构日期或结痂效果。`,
    `窗边居家场景，换${styling[1]}，安静正视镜头；接真实后续记录，不新增手撕痂皮动作，没有素材就保留原皮肤状态。`,
    `明亮客厅，换${styling[2]}，自然看向镜头；皮肤以真实获授权的最终记录为准，无记录时不移除痣、不生成疗效对比。`,
  ];
  const spoken = [s.line, ['我手上这瓶，给你们看清楚。', '这就是今天想了解的小瓶。', '拿近一点，你们看下包装。'][seed % 3], '用法还是得看说明。', ['我想把过程好好记下来。', '有记录，再聊变化。', '不拿别人的图当自己的。'][seed % 3], '先不着急下结论。', s.close];
  const captions = [opening, input.productName, '', '后续记录', '', s.close];
  const names = ['生活动作钩子', '产品展示', '使用素材位', '阶段观察', '后续状态', '生活收尾'];
  const shots = actions.map((action, i) => ({
    time: `${bounds[i]}–${bounds[i + 1]}s`, seconds: `${bounds[i + 1] - bounds[i]}s`, name: names[i], purpose: i === 0 ? '前三秒钩子' : names[i],
    image: `${i === 1 ? product : person}。${action}真实手机摄影，9:16，中景固定，保留毛孔，不磨皮。独立单图，无字幕无拼图。`,
    video: `${action}${silent ? '不开口、不说话。' : `自然说：“${spoken[i]}”`}中景构图，轻微手持晃动，禁止变焦；普通手机质感，不生成字幕。`,
  }));
  return {
    id, createdAt, input, ruleVersion: '2026-09-07 · 历史去重', conceptKey: concept[0],
    noveltyNote: '情境与核心动作作为故事标识，跨批次、跨口播模式去重；服装和同义句变化不计为新故事。有限故事库耗尽会停止。',
    direction: { title: opening, summary: `${silent ? '无口播' : '自然口播'} · ${s.person} · ${s.scene}。规则库组合，非实时AI推理，不保证投放效果。`, score: 0, tags: [silent ? '字幕驱动' : '自然口播', s.id === 'female_date' ? '约会风吹刘海' : '真实生活', '单颗痣'] },
    titleOptions: [opening, ...s.hooks.filter(h => h !== opening).slice(0, 2)],
    painAnalysis: '自己反复注意痣的位置，希望自己的在意能被理解，而不是被说小题大做；用具体动作表达，不贬低长相。',
    script: shots.map((shot, i) => ({ time: shot.time, label: silent ? '后期字幕' : '口播', text: silent ? captions[i] || '无字幕，保留画面' : spoken[i] })),
    shots,
    characterPrompt: `${person}。${s.scene}，${woman ? '简单日常上衣，素颜或淡妆' : '干净日常T恤'}。正脸中景，完整头部、颈部和肩膀，保留皮肤纹理，自然手机摄影，9:16。虚构原创人物，不冒充医生或专家；无产品、无字幕、无拼图。`,
    voicePrompt: silent ? undefined : `${woman ? '成年中国女性' : '成年中国男性'}自然聊天音色，像在家对朋友讲话；${jimengLearning.voice}不克隆真人声音。`,
    bgm: { mood: s.id === 'female_date' ? '轻甜、娇羞、自然约会感' : '克制、温暖的生活记录感', searchKeywords: s.id === 'female_date' ? ['轻甜木吉他', '约会轻音乐', '轻快纯音乐'] : ['温暖日常', '轻柔钢琴', '生活记录纯音乐'], volume: silent ? '从20%左右试起，保留环境音，以实际听感调整。' : '从10%左右试起，不能盖住人声。', timing: '开头留出半拍，产品出场轻卡点，结尾自然收音。选择已获商用授权音乐；关键词不是已授权曲目。' },
    negativePrompt: '换脸，多颗痣，痣移位，手指畸形，产品变大，包装篡改，变焦，塑料皮肤，血液伤口，强行撕痂，文字水印',
    editingTips: ['先生成定妆图，再在即梦引用同一张人物图逐镜生成；此网页只提供提示词。', '字幕在剪映添加；首句匹配开头动作，避免拍照时喊痛。', '阶段观察、后续状态、生活收尾换装换发型，只换造型不换脸。', '仅采用本人或已获授权素材；AI画面标识与商业使用要求发布前由公司复核。'],
    presets: ['公司即梦网页', '同一人物参考', '9:16', '分镜生成后剪辑'],
    complianceNote: '这是创意草稿，不是产品效果证明。未核实的亲测、闺蜜推荐、使用天数和疗效不自动写入；参考视频的前后图不能当作本产品效果。',
  };
}
