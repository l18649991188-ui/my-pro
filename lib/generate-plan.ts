import type { GeneratedPlan, ProductInput, Shot } from './plan-types';

type Scenario = {
  id: string;
  title: string;
  gender: 'male' | 'female';
  tag: string;
  pain: string;
  opening: string;
  openingLine: string;
  productScene: string;
  productLine: string;
  observe: string;
  finalAction: string;
  finalStyling: string;
  finalLine: string;
  bgm: {
    mood: string;
    searchKeywords: [string, string, string];
    timing: string;
  };
  alternateTitles: [string, string];
};

const scenarios: Scenario[] = [
  {
    id: 'male_shave',
    title: '刮胡子又碰到它，我真的忍很久了',
    gender: 'male',
    tag: '刮胡子痛点',
    pain: '刮胡子时容易碰到人中旁边的痣，动作会立刻停下来。',
    opening: '卫生间，男子用刀片刮胡刀刮胡须，不小心碰到人中旁边的痣，立刻停下并皱眉',
    openingLine: '啊，好痛！我真的忍你很久了！',
    productScene: '卧室桌面',
    productLine: '今天就试试这个。',
    observe: '卫生间镜前，男子抿嘴观察浅棕色干燥痂皮，只轻微左右转头',
    finalAction: '卫生间，男子用刀片刮胡刀刮人中右侧胡须，刮完后正视镜头微笑',
    finalStyling: '干净白色T恤，短发重新梳理整齐',
    finalLine: '舒服！看左下角。',
    bgm: {
      mood: '轻快、有一点搞怪的生活节奏',
      searchKeywords: ['轻快日常', '搞怪卡点', '轻节奏鼓点'],
      timing: '“啊，好痛”处停顿半拍，3秒产品出场跟鼓点硬切，揭痂后切入更明亮段落。',
    },
    alternateTitles: ['刮到这里的那一下，我终于忍不住了', '每次刮胡子都要绕开它'],
  },
  {
    id: 'male_photo',
    title: '拍证件照时，我又下意识偏过脸',
    gender: 'male',
    tag: '证件照反应',
    pain: '面对正面镜头时，总会下意识调整角度，不想让痣太显眼。',
    opening: '自助证件照机前，男子刚坐直又下意识偏过脸，用手摸了一下人中旁边的痣',
    openingLine: '等一下，还是换个角度吧。',
    productScene: '书桌旁',
    productLine: '这次认真试一下。',
    observe: '卧室镜前，男子靠近镜子观察浅棕色干燥痂皮，停顿后轻轻点头',
    finalAction: '自助证件照机前，男子自然坐直并正视镜头，同一位置只留浅淡印子',
    finalStyling: '纯色深蓝衬衫，短发整齐露出额头',
    finalLine: '这次不用躲了。',
    bgm: {
      mood: '轻松治愈、前后反差自然',
      searchKeywords: ['轻松治愈', '自信转场', '日常轻音乐'],
      timing: '开头用舒缓前奏，3秒产品镜头轻卡点，最终正视镜头时进入明亮副段。',
    },
    alternateTitles: ['不是不爱拍照，是总想换个角度', '这次拍证件照，我想正面坐好'],
  },
  {
    id: 'male_mask',
    title: '摘口罩时又碰到这里，真的很烦',
    gender: 'male',
    tag: '摘口罩动作',
    pain: '摘口罩或整理面部时容易碰到痣，久了会形成习惯性的小动作。',
    opening: '男子回到家摘下口罩，口罩边缘轻轻擦过人中旁边的痣，他立刻停住看向镜子',
    openingLine: '怎么又碰到了。',
    productScene: '卫生间置物架前',
    productLine: '今晚就试试它。',
    observe: '卫生间镜前，男子安静观察浅棕色干燥痂皮，只抿嘴不触碰',
    finalAction: '玄关镜前，男子自然摘下口罩并正视镜头，同一位置只留浅淡印子',
    finalStyling: '黑色轻薄外套，短发自然整理',
    finalLine: '现在自然多了。',
    bgm: {
      mood: '轻悬念开场，后半段逐渐放松',
      searchKeywords: ['轻悬念日常', '反转轻快', '简洁卡点'],
      timing: '摘口罩碰到痣时压低音乐，产品出场恢复节拍，最终摘口罩时落在完整鼓点。',
    },
    alternateTitles: ['一摘口罩，我就会先摸一下这里', '这个习惯性小动作，我终于不想忍了'],
  },
  {
    id: 'female_family',
    title: '女儿一拍照，我又下意识挡住脸',
    gender: 'female',
    tag: '家庭拍照',
    pain: '家人拍照时不是不想笑，而是会下意识遮住容易被看到的痣。',
    opening: '客厅里女儿举起手机拍照，妈妈刚要微笑又下意识侧脸，用手轻挡痣的位置',
    openingLine: '等一下，别拍这个角度。',
    productScene: '卧室梳妆台前',
    productLine: '这次我认真试试。',
    observe: '卧室镜前，妈妈观察浅棕色干燥痂皮，只轻微左右转头',
    finalAction: '客厅里女儿再次举起手机，妈妈自然正视镜头微笑，同一位置只留浅淡印子',
    finalStyling: '米白色针织衫，头发扎成自然低马尾',
    finalLine: '这次可以拍了。',
    bgm: {
      mood: '温暖治愈、真实家庭记录感',
      searchKeywords: ['温暖家庭', '治愈日常', '轻柔钢琴'],
      timing: '开头保留人物原声，3秒后轻柔进入；揭痂时弱化，最终合照时进入温暖高潮。',
    },
    alternateTitles: ['不是不想拍，是以前总想躲角度', '女儿再拍照时，我终于没挡脸'],
  },
  {
    id: 'female_makeup',
    title: '遮了好几层，镜头里还是先看到它',
    gender: 'female',
    tag: '遮瑕痛点',
    pain: '化妆时反复遮盖仍然会注意到同一个位置，步骤多了也不自然。',
    opening: '梳妆台前，女生用粉扑轻按痣的位置，放下粉扑后看着镜子皱眉',
    openingLine: '遮了这么久，还是看得见。',
    productScene: '梳妆台桌面',
    productLine: '换个办法试试。',
    observe: '梳妆台镜前，女生观察浅棕色干燥痂皮，只轻轻抿嘴',
    finalAction: '梳妆台前，女生完成自然淡妆后正视手机镜头，同一位置只留浅淡印子',
    finalStyling: '浅色衬衫，长发自然披下',
    finalLine: '这样看着自然多了。',
    bgm: {
      mood: '精致轻快、美妆生活氛围',
      searchKeywords: ['美妆轻快', '精致生活', '清爽卡点'],
      timing: '粉扑放下时卡第一拍，产品和点涂镜头跟节奏硬切，最终淡妆展示进入轻快副段。',
    },
    alternateTitles: ['粉扑按了好几遍，我还是先看见这里', '不是妆不够厚，是这个位置太抢镜'],
  },
  {
    id: 'female_mask',
    title: '一摘口罩，我就忍不住先看这里',
    gender: 'female',
    tag: '摘口罩反应',
    pain: '摘下口罩面对镜子或镜头时，总会第一时间确认痣是否显眼。',
    opening: '女生回到家对着镜子摘下口罩，视线立刻停在人中旁边的痣上',
    openingLine: '每次都会先看到它。',
    productScene: '床头柜旁',
    productLine: '今晚试试这个。',
    observe: '卫生间镜前，女生安静观察浅棕色干燥痂皮，只轻微侧头',
    finalAction: '窗边自然光下，女生摘下口罩并正视手机镜头，同一位置只留浅淡印子',
    finalStyling: '浅卡其色外套，头发自然半扎',
    finalLine: '现在不用躲镜头了。',
    bgm: {
      mood: '清新治愈、自然生活感',
      searchKeywords: ['清新治愈', '自然日常', '轻快木吉他'],
      timing: '摘口罩后留半拍停顿，产品出场开始节奏，窗边最终状态落在明亮旋律点。',
    },
    alternateTitles: ['口罩摘下来的第一秒，我总会看这里', '以前一摘口罩就先偏过脸'],
  },
];

const malePersonas = [
  '25岁左右中国男性，短发，普通真实长相',
  '32岁左右中国男性，整洁居家穿着，普通真实长相',
  '40岁左右中国男性，自然肤质，非网红脸',
];

const femalePersonas = [
  '26岁左右中国女性，普通真实长相',
  '38岁左右中国宝妈，气质温和，非网红脸',
  '45岁左右中国女性，自然肤质，真实生活感',
];

const stageStyling = {
  male: {
    observe: '浅灰色居家T恤，短发略微凌乱',
    peel: '深蓝色居家上衣，短发重新梳理整齐',
  },
  female: {
    observe: '米色居家服，头发扎成低马尾',
    peel: '浅蓝色居家服，头发盘成松散低丸子头',
  },
};

const storyboardTemplates = {
  male: [
    [
      { image: '/storyboards/male-hook.jpg', note: '卫生间正面中景，先用刮胡子或整理面部的意外动作抓人。' },
      { image: '/storyboards/male-product.jpg', note: '产品只露出一秒，人物拿起展示后立刻进入下一镜。' },
      { image: '/storyboards/male-apply.jpg', note: '正面中景，牙签蘸膏体，精准点在痣的位置，产品容器不入镜。' },
      { image: '/storyboards/male-observe.jpg', note: '换居家造型后观察结痂，只保留轻微转头或抿嘴。' },
      { image: '/storyboards/male-peel.jpg', note: '手部轻捏微翘痂皮边缘，保持中景，避免血液和伤口。' },
      { image: '/storyboards/male-final.jpg', note: '最终状态回到生活动作中，正视镜头并给出自然引导。' },
    ],
    [
      { image: '/storyboards/gpt-male-hook.jpg', note: 'GPT随机人物：卫生间中景，刮胡子碰到痣后停顿。' },
      { image: '/storyboards/gpt-male-product.jpg', note: 'GPT随机人物：卧室桌面短暂展示白色产品罐。' },
      { image: '/storyboards/gpt-male-apply.jpg', note: 'GPT随机人物：牙签点涂，产品容器不入镜。' },
      { image: '/storyboards/gpt-male-observe.jpg', note: 'GPT随机人物：换浅灰居家服后，在镜前观察结痂。' },
      { image: '/storyboards/gpt-male-peel.jpg', note: 'GPT随机人物：换深蓝居家服，轻轻处理微翘痂皮。' },
      { image: '/storyboards/gpt-male-final.jpg', note: 'GPT随机人物：换白T恤，在明亮生活场景自然看手机。' },
    ],
    [
      { image: '/storyboards/gpt-male-young-hook.jpg', note: 'GPT大学生：宿舍中景，发现痣后先停顿。' },
      { image: '/storyboards/gpt-male-young-product.jpg', note: 'GPT大学生：宿舍桌前短暂展示白色产品罐。' },
      { image: '/storyboards/gpt-male-young-apply.jpg', note: 'GPT大学生：牙签点涂，产品容器不入镜。' },
      { image: '/storyboards/gpt-male-young-observe.jpg', note: 'GPT大学生：镜前观察结痂，只做轻微转头。' },
      { image: '/storyboards/gpt-male-young-peel.jpg', note: 'GPT大学生：同一人物换造型后，轻轻处理微翘痂皮。' },
      { image: '/storyboards/gpt-male-young-final.jpg', note: 'GPT大学生：校园咖啡店看手机，状态自然放松。' },
    ],
    [
      { image: '/storyboards/gpt-male-mature-hook.jpg', note: 'GPT成熟男士：居家镜前发现痣，真实生活感。' },
      { image: '/storyboards/gpt-male-mature-product.jpg', note: 'GPT成熟男士：书桌前短暂展示白色产品罐。' },
      { image: '/storyboards/gpt-male-mature-apply.jpg', note: 'GPT成熟男士：牙签点涂，中景固定。' },
      { image: '/storyboards/gpt-male-mature-observe.jpg', note: 'GPT成熟男士：换灰色居家服后观察结痂。' },
      { image: '/storyboards/gpt-male-mature-peel.jpg', note: 'GPT成熟男士：换深色外套，轻轻处理微翘痂皮。' },
      { image: '/storyboards/gpt-male-mature-final.jpg', note: 'GPT成熟男士：下班后咖啡店看手机，自然微笑。' },
    ],
  ],
  female: [
    [
      { image: '/storyboards/female-hook.jpg', note: '正面中景，摘口罩、遮瑕或拍照时的下意识反应作为钩子。' },
      { image: '/storyboards/female-product.jpg', note: '产品在卧室或梳妆台短暂露出，避免长时间讲解。' },
      { image: '/storyboards/female-apply.jpg', note: '正面中景，牙签点涂动作清楚，人物与痣的位置保持一致。' },
      { image: '/storyboards/female-observe.jpg', note: '换一套居家服后在镜前观察结痂，画面安静、不加额外动作。' },
      { image: '/storyboards/female-peel.jpg', note: '换发型或服装体现时间变化，轻轻揭下痂皮，不做特写放大。' },
      { image: '/storyboards/female-final.jpg', note: '换成适合外出或自拍的造型，在自然光下展示完整皮肤状态。' },
    ],
    [
      { image: '/storyboards/gpt-female-hook.jpg', note: 'GPT随机人物：卧室中景，摘下面膜或口罩后发现痣。' },
      { image: '/storyboards/gpt-female-product.jpg', note: 'GPT随机人物：梳妆台旁短暂展示白色产品罐。' },
      { image: '/storyboards/gpt-female-apply.jpg', note: 'GPT随机人物：牙签点涂，人物和痣的位置保持一致。' },
      { image: '/storyboards/gpt-female-observe.jpg', note: 'GPT随机人物：换米色居家服，在镜前安静观察结痂。' },
      { image: '/storyboards/gpt-female-peel.jpg', note: 'GPT随机人物：换浅蓝居家服和低丸子头，轻轻处理微翘痂皮。' },
      { image: '/storyboards/gpt-female-final.jpg', note: 'GPT随机人物：换浅色外套，在窗边咖啡店自然看手机。' },
    ],
    [
      { image: '/storyboards/gpt-female-mature-hook.jpg', note: 'GPT宝妈：梳妆台镜前发现痣，生活感自然。' },
      { image: '/storyboards/gpt-female-mature-product.jpg', note: 'GPT宝妈：短暂展示白色产品罐后立即切镜。' },
      { image: '/storyboards/gpt-female-mature-apply.jpg', note: 'GPT宝妈：牙签点涂，产品容器不入镜。' },
      { image: '/storyboards/gpt-female-mature-observe.jpg', note: 'GPT宝妈：换米色居家服后在镜前观察结痂。' },
      { image: '/storyboards/gpt-female-mature-peel.jpg', note: 'GPT宝妈：换浅蓝造型后，轻轻处理微翘痂皮。' },
      { image: '/storyboards/gpt-female-mature-final.jpg', note: 'GPT宝妈：社区咖啡店看手机，表情轻松自然。' },
    ],
  ],
};

const negativePrompt = '变焦，特写放大，换脸，人物变形，手指畸形，痣移位或变形，膏体流动，血液，伤口，夸张红肿，痂皮反复出现，背景跳变，文字水印';

function hashSeed(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function choose<T>(items: T[], seed: number, offset = 0) {
  return items[(seed + offset) % items.length];
}

function buildTimes(duration: string) {
  const total = Number.parseInt(duration, 10) || 15;
  const boundaries = total <= 12 ? [0, 3, 5, 7, 8, 10, total] : total >= 20 ? [0, 3, 6, 10, 13, 17, total] : [0, 3, 5, 8, 10, 12, total];
  return boundaries.slice(0, 6).map((start, index) => ({
    time: `${start}‑${boundaries[index + 1]}s`,
    seconds: `${boundaries[index + 1] - start}s`,
  }));
}

function scenarioPool(input: ProductInput) {
  if (input.directionPreference && input.directionPreference !== 'auto') {
    const requested = scenarios.find((scenario) => scenario.id === input.directionPreference);
    if (requested) return [requested];
  }

  if (input.genderPreference === 'male') return scenarios.filter((scenario) => scenario.gender === 'male');
  if (input.genderPreference === 'female') return scenarios.filter((scenario) => scenario.gender === 'female');

  const includesMale = input.audience.includes('男');
  const includesFemale = input.audience.includes('女');
  if (includesMale && !includesFemale) return scenarios.filter((scenario) => scenario.gender === 'male');
  if (includesFemale && !includesMale) return scenarios.filter((scenario) => scenario.gender === 'female');
  return scenarios;
}

function selectScenario(input: ProductInput, seed: number, previousDirection?: string) {
  const pool = scenarioPool(input);
  const withoutPrevious = previousDirection ? pool.filter((scenario) => scenario.title !== previousDirection) : pool;
  return choose(withoutPrevious.length ? withoutPrevious : pool, seed);
}

export function generatePlan(input: ProductInput, id: string, createdAt: number, previousDirection?: string): GeneratedPlan {
  const seed = hashSeed(`${id}|${input.productName}|${input.audience}|${createdAt}`);
  const scenario = selectScenario(input, seed, previousDirection);
  const personas = scenario.gender === 'male' ? malePersonas : femalePersonas;
  const styling = stageStyling[scenario.gender];
  const storyboard = choose(storyboardTemplates[scenario.gender], seed, 11);
  const persona = choose(personas, seed, 7);
  const personWord = scenario.gender === 'male' ? '男子' : '女生';
  const times = buildTimes(input.duration);
  const baseVisual = `${persona}，真实手机UGC，自然肤质，9:16竖屏`;
  const productSpec = input.productName.includes('点痣') ? `${input.productName}（高约2.5厘米、宽约1.5厘米）` : input.productName;
  const normalizeReference = (value?: string) => {
    const trimmed = value?.trim();
    if (!trimmed) return '';
    return trimmed.startsWith('@') ? trimmed : `@${trimmed}`;
  };
  const productReference = normalizeReference(input.productReference);
  const moleReference = normalizeReference(input.moleReference);
  const scabReference = normalizeReference(input.scabReference);
  const scabInstruction = scabReference ? `痂皮参考${scabReference}` : '痂皮颜色和形态保持一致';
  const silent = input.outputMode === 'silent_batch';
  const silentSubtitle = scenario.title.replace(/，/g, '，').replace(/[！。]/g, '');

  const shots: Shot[] = [
    {
      ...times[0],
      name: scenario.title,
      purpose: '前三秒钩子',
      storyboardImage: storyboard[0].image,
      storyboardNote: storyboard[0].note,
      image: `${baseVisual}，${scenario.opening}，中景，痣清晰但不放大。`,
      video: silent
        ? `UGC真实感，中景固定，禁止变焦。${scenario.opening}。人物不开口、不说话，只做这一个动作；画面底部字幕：“${silentSubtitle}”。痣的位置不变。`
        : `UGC真实感，中景固定，禁止变焦。${scenario.opening}，说：“${scenario.openingLine}”只做这一个动作，痣的位置不变。`,
    },
    {
      ...times[1],
      name: `展示${input.productName}`,
      purpose: '产品露出',
      storyboardImage: storyboard[1].image,
      storyboardNote: storyboard[1].note,
      image: `${baseVisual}，${scenario.productScene}摆放${productSpec}${productReference}，${personWord}伸手准备拿起产品，中景。`,
      video: silent
        ? `UGC真实感，中景固定，禁止变焦。${scenario.productScene}，${personWord}拿起${productSpec}${productReference}展示1秒后放回。不开口、不说话，只展示产品。`
        : `UGC真实感，中景固定，禁止变焦。${scenario.productScene}，${personWord}拿起${productSpec}${productReference}展示1秒，说：“${scenario.productLine}”随后放回。只展示产品。`,
    },
    {
      ...times[2],
      name: '牙签精准点涂',
      purpose: '点涂动作',
      storyboardImage: storyboard[2].image,
      storyboardNote: storyboard[2].note,
      image: `${baseVisual}，正视镜头，尖头牙签末端蘸乳白色膏体，靠近痣${moleReference}，中景，产品容器不入镜。`,
      video: `UGC真实感，中景固定，禁止变焦。${personWord}用蘸有乳白色膏体的尖头牙签精准覆盖痣${moleReference}。产品不入镜；痣的大小、位置、形态不变；膏体不要流动。`,
    },
    {
      ...times[3],
      name: '观察结痂状态',
      purpose: '结痂观察',
      storyboardImage: storyboard[3].image,
      storyboardNote: storyboard[3].note,
      image: `${baseVisual}，同一人物换成${styling.observe}，${scenario.observe}，中景，痂皮${scabReference}边缘微翘。`,
      video: `UGC真实感，中景固定，禁止变焦。同一人物换成${styling.observe}，五官和痂皮位置保持一致。${scenario.observe}。${scabInstruction}，无其他动作。`,
    },
    {
      ...times[4],
      name: '轻轻揭下痂皮',
      purpose: '变化镜头',
      storyboardImage: storyboard[4].image,
      storyboardNote: storyboard[4].note,
      image: `${baseVisual}，同一人物换成${styling.peel}，拇指和食指轻捏微翘痂皮${scabReference}边缘，表情专注，中景，无血液。`,
      video: `UGC真实感，中景固定。同一人物换成${styling.peel}，五官和痂皮位置保持一致。拇指和食指轻轻揭下微翘痂皮${scabReference}，下面只留浅淡新皮印子，无血液、无伤口。揭下后不得再出现痣或痂皮。`,
    },
    {
      ...times[5],
      name: '展示完整皮肤状态',
      purpose: '结果与引导',
      storyboardImage: storyboard[5].image,
      storyboardNote: storyboard[5].note,
      image: `${baseVisual}，同一人物换成${scenario.finalStyling}，${scenario.finalAction}，中景。`,
      video: silent
        ? `UGC真实感，中景固定，禁止变焦。同一人物换成${scenario.finalStyling}，五官和原位置保持一致。${scenario.finalAction}。不再出现痣或痂皮，不开口、不说话；画面字幕：“这次，不用再躲着镜头了”。`
        : `UGC真实感，中景固定，禁止变焦。同一人物换成${scenario.finalStyling}，五官和原位置保持一致。${scenario.finalAction}。不再出现痣或痂皮，说：“${scenario.finalLine}”`,
    },
  ];

  return {
    id,
    createdAt,
    input,
    direction: {
      title: scenario.title,
      summary: silent
        ? `无口播画面版：开头用“${silentSubtitle}”引导，后续用真人生活画面和换装表现时间变化。`
        : `本次使用“${scenario.tag}”钩子；后续保持产品露出、精准点涂、结痂观察、揭痂和完整皮肤状态的六镜头结构。`,
      score: 86 + (seed % 9),
      tags: [scenario.tag, '单镜头单动作', '真人UGC'],
    },
    titleOptions: [scenario.title, ...scenario.alternateTitles],
    painAnalysis: scenario.pain,
    script: shots.map((shot) => ({ time: shot.time, label: shot.purpose, text: silent && shot.purpose === '前三秒钩子' ? `字幕：${silentSubtitle}` : shot.name })),
    shots,
    bgm: {
      ...scenario.bgm,
      volume: silent ? '无口播版本可用20%–25%，开头字幕出现时先压低半拍。' : '口播时10%–15%，无口播时20%–25%；始终保证人声清楚。',
    },
    negativePrompt,
    editingTips: [
      silent ? `前3秒只保留一个真实动作和字幕“${silentSubtitle}”，不要加口播。` : `前3秒只保留“${scenario.tag}”动作和对应台词，不混入其他情绪。`,
      '所有镜头直接硬切，一个镜头只保留一个动作。',
      productReference || moleReference || scabReference
        ? '已把你填写的产品、痣或结痂@参考编号放入对应镜头。'
        : '产品、痣和结痂参考素材请在即梦中分别@对应图片。',
      '观察结痂、揭下痂皮和最终状态分别更换服装与发型，只换造型，不换脸。',
    ],
    presets: ['即梦 Seedance 2.0 mini', '全能参考', '9:16', '720P'],
    complianceNote: '已避免把不同场景和台词混搭；功效及引导文案发布前仍需按公司和平台要求复核。',
  };
}
