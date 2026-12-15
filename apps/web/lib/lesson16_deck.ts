/** 第16课互动讲义（/16/ppt）— 面向听课者的讲解稿 */

export type Lesson16PathStep = {
  key: string;
  label: string;
  hint: string;
};

/** 先想一想，再展开讲解（讲解默认可见，不藏答案） */
export type Lesson16TeachBlock = {
  id: string;
  hook?: string;
  title: string;
  body: string[];
  refs?: string;
};

export type Lesson16ApplyOption = {
  id: string;
  label: string;
};

export const LESSON16_OUTCOMES: string[] = [
  '看见新盟约是在被掳、国度破碎的背景下，神给百姓的真实恢复应许。',
  '明白「律法写在心里」「新心新灵」怎样连到今天的欲望、习惯和关系。',
  '体会恢复不只发生在个人心里，也连到群体、土地，以及对万国的使命。',
];

export const LESSON16_PATH: Lesson16PathStep[] = [
  { key: 'read', label: '先读经文', hint: '在「经文」页按顺序读完 9 章' },
  { key: 'listen', label: '跟着讲解走', hint: '一页一事，停在你有感触的地方' },
  { key: 'pause', label: '想一想', hint: '灰色小问句可先自己回应，再读下文' },
  { key: 'live', label: '带走一步', hint: '最后一页写下本周可行动的一件事' },
];

export const LESSON16_INTRO_OPENING =
  '我们常常不是不懂规矩，而是懂了仍做不到。欲望、惯性、惧怕，还有身边人的眼光，都会拉着我们偏离。先知们所指的新盟约，不是多叠几条规条，而是神要更新我们的心，并把祂的话写进我们的生命里。';

export const LESSON16_INTRO_BLOCKS: Lesson16TeachBlock[] = [
  {
    id: 'intro-hook',
    hook: '想一想：规则都懂，为什么还是做不到？',
    title: '问题往往不在「知道太少」',
    body: [
      '我们知道很多该做的事，却仍旧被老习惯拖住。新盟约的应许，正是对着这种内心的无力而来——不只是脑袋再多记一点，而是整个人被带到神面前，重新对准祂。',
    ],
  },
  {
    id: 'intro-audience',
    hook: '想一想：这应许先是给谁的？',
    title: '先给经历被掳的以色列家与犹大家',
    body: [
      '耶利米书 31 章里的新盟约，不是抽象的个人公式，而是向真实破败的群体说话：国度倒了、人被掳了，但神仍应许恢复。',
      '所以今天我们读新盟约，不必把它理解成「废掉旧约、另起一个新宗教」，而是看见：失败的子民仍被邀请，把神的话放在心里，再次活成神的百姓。',
    ],
  },
];

export const LESSON16_GUIDE_BODY: string[] = [
  '在被掳的绝望里，耶利米传出盼望：神要把律法写在百姓心里，不再记念他们的罪，并要建立一个真正认识祂的群体。这不是轻看律法，而是让神的心意住进人的思想、选择与日子的细节里。',
  '以西结接着说，神要赐新心与新灵，使人能遵行祂的律例；干颓的骸骨也要重新连筋、用气、活过来——群体的恢复和内心的更新是一起的。',
  '以赛亚则预告仆人与世上的光：蒙恢复的百姓，不只为自己存活，也要把公理和光带给列国。个人、群体、万国，都在这应许的图景里。',
];

export const LESSON16_GUIDE_READ_LINK =
  '若你还没读今天的经文章节，可先切到「经文」页，再回来听这一段。';

export const LESSON16_CORE_BLOCKS: Lesson16TeachBlock[] = [
  {
    id: 'core-law',
    hook: '想一想：「写在心里」是不是就不用外面的诫命了？',
    title: '诫命没有作废，而是被活出来',
    body: [
      '经文没有说神的心意被废掉。祂的话不再只留在石版或书卷上，而是进入我们的欲望、判断和行动，以至于能真正行出来。',
    ],
    refs: '耶 31:31–34；申 30:6；来 8:8–12',
  },
  {
    id: 'core-know',
    hook: '想一想：「认识神」对你来说意味着什么？',
    title: '认识神，是在关系里照着祂的性情生活',
    body: [
      '这不只是积累关于神的资料，而是在日常里忠于祂——恨恶不义，善待困苦人。耶利米甚至把为贫寒者伸冤，和「认识我」连在一起。',
    ],
    refs: '耶 22:15–16；何 6:6；约一 2:3–6',
  },
  {
    id: 'core-heart',
    hook: '想一想：若神给你一颗「新心」，你最盼望哪一处先变？',
    title: '新心新灵，带来可见的群体改变',
    body: [
      '百姓会离弃偶像，照神的典章生活；土地与群体一起蒙恢复，再次作神的子民。心里的更新，从来不会和我们在家庭、教会、职场里的真实关系脱节。',
    ],
    refs: '结 36:24–28；结 37:1–14；加 5:22–25',
  },
  {
    id: 'core-forgive',
    hook: '想一想：被赦免之后，你还欠谁一句认真的对不起或弥补？',
    title: '赦免使人归零，却不叫人逃避责任',
    body: [
      '神应许不再记念我们的罪，也邀请我们记念自己的错失、为之羞愧，并开始新生活。赦免不是粉饰过去，而是让我们在关系里重新诚实、承担责任，像撒该那样具体修复。',
    ],
    refs: '耶 31:34；结 36:31；路 19:8–9',
  },
];

export const LESSON16_PANORAMA_BLOCKS: Lesson16TeachBlock[] = [
  {
    id: 'pan-continuity',
    title: '与西奈之约：目的延续，路径更新',
    body: [
      '「作神的百姓，照着祂的话生活」——这一方向没有变。新盟约特别强调：神要更新失败之人的心，把话语写进个人与群体，并借着赦罪带来真正的恢复。',
    ],
    refs: '耶 31:31–34；来 8:8–13',
  },
  {
    id: 'pan-jesus',
    title: '耶稣杯中的新约，承接先知的盼望',
    body: [
      '最后晚餐里，耶稣指着杯说与新约有关；因祂所付的代价，因罪破碎的人得以回到神面前，一个新的群体在桌边形成。各卷福音书如何展开这句话，仍要回到各自的上下文慢慢读——但轴线很清楚：从先知到新约，是同一条恢复之路。',
    ],
    refs: '路 22:20；林前 11:25；来 9:15',
  },
];

export const LESSON16_PANORAMA_CLOSE =
  '整本圣经告诉我们：新约不是扔掉神从前说的话，而是更新失败之人的心与群体，使我们真的活出神的心意。';

export const LESSON16_ONE_LINER =
  '新盟约，是神把话语写进心里、赦免罪孽，并恢复跌倒的百姓，让我们以新心对神、也对邻舍忠诚的应许。';

export const LESSON16_APPLY_INTRO =
  '不妨安静半分钟，问主：今天哪一句经文碰见了你？下面四项只是建议，你也可以根据自己正在经历的关系，定一个更贴地的小行动。';

export const LESSON16_APPLY_OPTIONS: Lesson16ApplyOption[] = [
  {
    id: 'apply-a',
    label: '每天固定 10 分钟读经，并写下一件「今天就能着手」的小事。',
  },
  {
    id: 'apply-b',
    label: '和一位信任的弟兄姐妹，分享一个你想调整的习惯，在一周内彼此打气。',
  },
  {
    id: 'apply-c',
    label: '若你已经口头求得原谅，却还没承担该承担的责任，为此订下一步（道歉、赔偿或修补关系）。',
  },
  {
    id: 'apply-d',
    label: '把今天所领受的恢复，用一句话、一点时间或一个行动，带给身边的人。',
  },
];

export const LESSON16_APPLY_PRAYER =
  '赐新心的神，求你不只让我明白你的话，也给我力量去行。让我在赦免中不再逃避当尽的责任，愿意重建信任，恢复与祢、与人同行的群体。阿们。';

export const LESSON16_APPLY_STORAGE_KEY = 'lesson16_apply_v2';

export type Lesson16SlideMeta =
  | { id: string; kind: 'cover'; title: string }
  | { id: string; kind: 'outcomes'; title: string }
  | { id: string; kind: 'path'; title: string }
  | { id: string; kind: 'intro'; title: string }
  | { id: string; kind: 'guide'; title: string }
  | { id: string; kind: 'core'; title: string }
  | { id: string; kind: 'panorama'; title: string }
  | { id: string; kind: 'oneliner'; title: string }
  | { id: string; kind: 'apply'; title: string };

export const LESSON16_SLIDES: Lesson16SlideMeta[] = [
  { id: 'cover', kind: 'cover', title: '开篇' },
  { id: 'outcomes', kind: 'outcomes', title: '我们会看见' },
  { id: 'path', kind: 'path', title: '怎么读这一课' },
  { id: 'intro', kind: 'intro', title: '从哪里进入' },
  { id: 'guide', kind: 'guide', title: '先知说了什么' },
  { id: 'core', kind: 'core', title: '四个关键问题' },
  { id: 'panorama', kind: 'panorama', title: '串起整本圣经' },
  { id: 'oneliner', kind: 'oneliner', title: '带走一句话' },
  { id: 'apply', kind: 'apply', title: '这一周的脚步' },
];