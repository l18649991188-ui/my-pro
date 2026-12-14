export type ProductInput = {
  productName: string;
  category: string;
  audience: string;
  sellingPoints: string;
  duration: string;
  platform: string;
  genderPreference?: string;
  directionPreference?: string;
  productReference?: string;
  moleReference?: string;
  scabReference?: string;
  outputMode?: 'single' | 'silent' | 'silent_batch';
  batchCount?: number;
  customHook?: string;
  moleLocation?: string;
  productHeight?: string;
  personReference?: string;
  excludedHooks?: string;
};

export type ScriptLine = {
  time: string;
  label: string;
  text: string;
};

export type Shot = {
  time: string;
  seconds: string;
  name: string;
  purpose: string;
  storyboardImage?: string;
  storyboardNote?: string;
  image: string;
  video: string;
};

export type BgmSuggestion = {
  mood: string;
  searchKeywords: string[];
  volume: string;
  timing: string;
};

export type GeneratedPlan = {
  id: string;
  createdAt: number;
  input: ProductInput;
  direction: {
    title: string;
    summary: string;
    score: number;
    tags: string[];
  };
  titleOptions: string[];
  painAnalysis: string;
  script: ScriptLine[];
  shots: Shot[];
  bgm?: BgmSuggestion;
  negativePrompt: string;
  editingTips: string[];
  presets: string[];
  complianceNote: string;
  characterPrompt?: string;
  voicePrompt?: string;
  ruleVersion?: string;
  conceptKey?: string;
  noveltyNote?: string;
};
