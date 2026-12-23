import type { BeginnerFaq, CareTip, DailyPlanItem } from './types';

/**
 * Structured 10-minute daily beginner routine tailored to an Easttop 24-hole C tremolo harmonica.
 */
export const DAILY_PRACTICE_PLAN: readonly DailyPlanItem[] = [
  {
    id: 'plan-1-warmup',
    order: 1,
    title: '中音 1 长音热身 & 找口型',
    durationMinutes: 2,
    focus: '单音纯净度 + 放松深呼吸',
    description:
      '找到东方鼎第 9 孔（中音 1 标记），轻吹 4 拍、停 1 拍，重复 4 次；再右移 1 孔轻吸第 10 孔（中音 2）4 拍，检查声音是否干净无杂音。',
    targetHoles: [9, 10],
    recommendedTab: 'tuner',
  },
  {
    id: 'plan-2-mid-scale',
    order: 2,
    title: '中音八度音阶爬楼梯（攻克 7/1̇）',
    durationMinutes: 2,
    focus: '吹吸交替 + 第 15/16 孔倒置肌肉记忆',
    description:
      '慢速从第 9 孔上行到高音 1̇（9-10-11-12-13-14-16-15）再下行返回，来回 3 遍。特别留意 14 吸 → 16 吸 → 15 吹的折返动作。',
    targetHoles: [9, 10, 11, 12, 13, 14, 16, 15],
    recommendedTab: 'free',
  },
  {
    id: 'plan-3-register-bridge',
    order: 3,
    title: '低音 5̣/6̣/7̣ 跨区移琴小操',
    durationMinutes: 2,
    focus: '头不动手动 + 跨区精准定位',
    description:
      '练习高频衔接「9吹(1) → 7吹(5̣) → 6吸(6̣) → 8吸(7̣) → 9吹(1)」，让双手记住 2 孔、3 孔平移的距离感。',
    targetHoles: [6, 7, 8, 9],
    recommendedTab: 'lessons',
  },
  {
    id: 'plan-4-song-wait',
    order: 4,
    title: '曲谱跟练（逐音跟吹 1 首目标曲）',
    durationMinutes: 3,
    focus: '把单音连成动听的完整乐句',
    description:
      '在「曲谱跟练」选一首当前正在攻克的曲子，先用 0.75x 速度开启“逐音跟吹模式”把易错小节走稳，再用原速连贯吹奏一遍。',
    recommendedTab: 'practice',
  },
  {
    id: 'plan-5-cool-clean',
    order: 5,
    title: '自由哼吹 & 拍干保养收尾',
    durationMinutes: 1,
    focus: '愉悦收官 + 延长爱琴寿命',
    description:
      '随性吹一段最喜欢的小旋律，练完后吹口朝下在掌心轻拍 3–4 下甩出冷凝水，用干琴布擦净盖板后敞开晾干 5 分钟再放回琴盒。',
    recommendedTab: 'free',
  },
] as const;

/**
 * Practical Easttop 24-hole tremolo harmonica care & maintenance guide.
 */
export const CARE_TIPS: readonly CareTip[] = [
  {
    id: 'care-before-play',
    category: 'before',
    categoryLabel: '吹前准备',
    title: '饭后清水漱口，再拿起口琴',
    description:
      '食物残渣、含糖饮料和奶茶是最容易粘住磷青铜簧片的“隐形杀手”，会让某个音孔突然哑音或变调。',
    actionPoints: [
      '吹琴前先喝两口温开水并漱口，保持口腔清爽无油腻。',
      '冬天口琴冰凉时，先双手合握琴身焐热 20 秒，能大幅减少琴内冷凝水并保护簧片弹性。',
    ],
  },
  {
    id: 'care-during-play',
    category: 'during',
    categoryLabel: '吹奏习惯',
    title: '切忌猛吹猛吸，温柔呵护簧片',
    description:
      '东方鼎 T2403 / T2406S 采用灵敏的磷青铜簧片，过度用力吹吸不仅音色发破，长期还会导致簧片疲劳走音甚至断裂。',
    actionPoints: [
      '把力度控制在自然呼吸的 30%–50%，靠稳定气息而非蛮力发声。',
      '感觉琴内积水有咕噜声时，随时暂停并轻拍出水，不要硬吹。',
    ],
  },
  {
    id: 'care-after-play',
    category: 'after',
    categoryLabel: '练后清洁',
    title: '拍水 → 擦板 → 晾干三步曲',
    description:
      '每次练习结束后只需 30 秒，就能让爱琴保持多年清亮音色、不发霉、无异味。',
    actionPoints: [
      '吹口朝下，在左手掌心（或干净大腿上）轻拍 3–5 下，震出内部水汽。',
      '用随琴附带的超细纤维琴布擦拭不锈钢盖板上的指纹和唇印。',
      '先敞开琴盒在通风阴凉处自然风干 10–15 分钟，完全干燥后再合盒收纳。',
    ],
  },
  {
    id: 'care-storage',
    category: 'storage',
    categoryLabel: '收纳卫生',
    title: '专琴专用，远离高温暴晒',
    description:
      '口琴属于贴口吹奏乐器，良好的存放环境对卫生和 ABS/金属琴格寿命同样重要。',
    actionPoints: [
      '口琴尽量专人专用；若需日常消毒，可用微湿的 75% 酒精棉片轻擦金属盖板外表面（切勿让酒精渗入琴孔或用热水浸泡）。',
      '避免放在车内暴晒、暖气片旁或潮湿浴室中。',
    ],
  },
  {
    id: 'care-warning',
    category: 'warning',
    categoryLabel: '避坑提醒',
    title: '这三件事千万别对复音口琴做！',
    description: '新手最容易好心办坏事的三个保养雷区。',
    actionPoints: [
      '❌ 不要直接用热水冲洗或浸泡整支口琴（容易导致内部金属部件氧化、音准变化或木格变形）。',
      '❌ 不要用牙签、回形针去捅吹口里的簧片，极易捅弯报废。',
      '❌ 练完满是水汽时不要立刻密闭关盒，闷在盒里容易产生水垢和异味。',
    ],
  },
] as const;

/**
 * Frequently asked questions specifically for Easttop 24-hole C tremolo beginners.
 */
export const BEGINNER_FAQS: readonly BeginnerFaq[] = [
  {
    id: 'faq-double-row',
    question: '为什么东方鼎 24 孔有上下两排 48 个格？我该吹上排还是下排？',
    shortAnswer: '上下两格是一组，同时含住一起吹或一起吸！',
    detail:
      '复音口琴的“复音”二字就来源于双排设计：同一列上下两格装有两片同音但频率相差几音分的簧片。嘴唇同时包住上下两格发声，两片簧片共同振动产生柔和的“拍频”颤音，这正是复音口琴最迷人的音色。如果只吹单排，声音会单薄且容易漏风。',
    relatedHoles: [9],
  },
  {
    id: 'faq-draw-muffled',
    question: '为什么吹气很响亮，但吸气音（比如第 10 孔 2、第 12 孔 4）发闷或吹不响？',
    shortAnswer: '90% 是喉咙太紧或鼻子漏气，放松像“闻花香”一样轻吸就好！',
    detail:
      '新手吸气时常会下意识撅紧嘴唇“嘬”或者用鼻子一起吸气，导致经过簧片的气流变细、口腔共鸣变窄。试着把下巴自然垂松，舌头平放，轻轻闭住鼻腔通道，用腹部带动气息像闻花香一样柔缓吸进嘴里，吸气音立刻就会和吹气音一样清脆！',
    relatedHoles: [10, 12, 14],
  },
  {
    id: 'faq-hole-silent',
    question: '某个孔（尤其是高音或低音孔）突然吹不响了，是口琴坏了吗？',
    shortAnswer: '多半不是坏了，先排查气息方式和冷凝水粘簧！',
    detail:
      '低音孔（1–5 孔）簧片较长，猛吹反而容易“堵死”，需要口腔打开、深沉缓吹；高音孔（17–24 孔）簧片短小，猛吸会卡音，需要轻细柔风。如果平时很响的孔突然哑音，通常是口水或微小碎屑粘住了簧片——将吹口朝下在掌心轻拍几下，再轻轻一吹一吸试探，通常立刻恢复。',
    relatedHoles: [1, 3, 21, 23],
  },
  {
    id: 'faq-why-7-1-swapped',
    question: '为什么第 15 孔吹出来是高音 1̇，中音 7 却跑到了第 16 孔？',
    shortAnswer: '因为每个八度有 3 个吹音（1/3/5）和 4 个吸音（2/4/6/7），严格交替必然错位。',
    detail:
      '东方鼎 24 孔采用标准亚式独奏排列，全琴严格遵守「奇数孔吹、偶数孔吸」。中音区吹完 1(9)、3(11)、5(13) 后，下一个吹孔第 15 孔自然轮到高音 1̇；而吸音 2(10)、4(12)、6(14) 后面还剩一个中音 7，只能落在第 16 孔吸气。花 3 分钟专练「14吸 → 16吸 → 15吹」很快就会形成肌肉记忆！',
    relatedHoles: [14, 15, 16],
  },
  {
    id: 'faq-piano-octave',
    question: '为什么用调音器测我的第 9 孔（中音 1）显示的是 C5（523 Hz），而不是中央 C4？',
    shortAnswer: '这是 24 孔 C 调复音口琴的标准声学设计，整体比钢琴高一个八度！',
    detail:
      '标准 24 孔 C 调复音口琴的第 3 孔（低音 1̣）对应钢琴中央 C4（261.63 Hz），我们最常用的第 9 孔（中音 1）实际声学频率为 C5（523.25 Hz），一直延伸到第 23 孔的 E7（2637 Hz）。本应用的合成器音色与实时麦克风纠错已完全按真实声学音高精准校准，拿着实体东方鼎对着麦克风吹就能直接识别！',
    relatedHoles: [3, 9, 15, 21],
  },
  {
    id: 'faq-single-note-bleed',
    question: '总是忍不住吹出隔壁孔的杂音（两个音一起响）怎么办？',
    shortAnswer: '嘴唇稍微包深、向中心微收，配合「实时纠错」或交互口琴慢练单孔。',
    detail:
      '新手嘴唇常只贴在琴格最边缘，气流容易横向散开串到左右相邻孔。试着嘴唇湿润后把口琴多含进约 3–5 毫米，嘴角微收呈小椭圆，让气流像细水柱一样垂直进入目标孔。每次只练一个孔（先从第 9 孔开始），稳定后再每次移 1 孔。',
    relatedHoles: [9, 10, 11],
  },
] as const;
