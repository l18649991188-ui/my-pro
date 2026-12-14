'use client';

import { FormEvent, useEffect, useState } from 'react';
import type { GeneratedPlan, ProductInput } from '@/lib/plan-types';
import { productionRules } from '@/lib/production-plan';
import { jimengLearning } from '@/lib/fresh-concepts';
import PlannerCanvas from './PlannerCanvas';

const initialForm: ProductInput = {
  productName: '点痣膏',
  category: '美妆个护',
  audience: '18‑60岁女性与男性',
  sellingPoints: '居家使用、精准点涂、改善面部痣的观感',
  duration: '15秒',
  platform: '抖音',
  genderPreference: 'auto',
  directionPreference: 'auto',
  productReference: '',
  moleReference: '',
  scabReference: '',
  outputMode: 'silent',
  batchCount: 3,
  productHeight: '3',
  moleLocation: '嘴角旁',
  customHook: '',
  personReference: '',
};

const fields = [
  { key: 'productName', label: '产品名称', hint: '例如：点痣膏' },
  { key: 'category', label: '产品类别', hint: '例如：美妆个护' },
  { key: 'audience', label: '目标人群', hint: '例如：30‑45岁女性' },
  { key: 'sellingPoints', label: '核心卖点', hint: '输入2‑3个真实卖点' },
] as const;

const directionOptions = [
  ['auto', '自动换一个'],
  ['everyday', '生活瞬间'],
  ['dressing', '穿搭与整理'],
  ['social', '社交小动作'],
  ['desk', '桌边随手分享'],
] as const;

type View = 'canvas' | 'form' | 'result' | 'batch' | 'history';

export default function Home() {
  const [form, setForm] = useState<ProductInput>(initialForm);
  const [view, setView] = useState<View>('canvas');
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);
  const [batchPlans, setBatchPlans] = useState<GeneratedPlan[]>([]);
  const [history, setHistory] = useState<GeneratedPlan[]>([]);
  const [copied, setCopied] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void loadHistory(false);
  }, []);

  async function loadHistory(showView = true) {
    if (showView) setView('history');
    setHistoryLoading(true);
    setError('');
    try {
      const response = await fetch('/api/plans');
      if (!response.ok) throw new Error('历史方案读取失败。');
      const data = (await response.json()) as { plans: GeneratedPlan[] };
      setHistory(data.plans);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '历史方案读取失败。');
    } finally {
      setHistoryLoading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = (await response.json()) as { plan?: GeneratedPlan; plans?: GeneratedPlan[]; error?: string };
      if (!response.ok || !data.plan) throw new Error(data.error || '方案生成失败。');
      setPlan(data.plan);
      const plans = data.plans?.length ? data.plans : [data.plan];
      setBatchPlans(plans);
      setHistory((current) => [...plans, ...current.filter((item) => !plans.some((plan) => plan.id === item.id))]);
      setView(form.outputMode === 'silent_batch' ? 'batch' : 'result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '方案生成失败。');
    } finally {
      setLoading(false);
    }
  }

  async function copyText(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      window.setTimeout(() => setCopied(''), 1600);
    } catch {
      setError('复制未成功，请选中文本框里的内容手动复制。');
    }
  }

  function openPlan(item: GeneratedPlan) {
    setPlan(item);
    setBatchPlans([]);
    setForm(item.input);
    setView('result');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const progressText = view === 'canvas' ? '策划与素材编排' : view === 'form' ? '免费规则生成' : view === 'history' ? '历史素材数据库' : '方案已生成并保存';

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">V</span>
          <span><strong>视创 AI</strong><small>电商短视频助手</small></span>
        </div>

        <nav aria-label="主导航">
          <button className={`nav-item ${view === 'canvas' ? 'active' : ''}`} type="button" onClick={() => { setView('canvas'); setError(''); }}>
            <span className="nav-icon">▦</span>编排画布
          </button>
          <button className={`nav-item ${['form', 'result', 'batch'].includes(view) ? 'active' : ''}`} type="button" onClick={() => { setView('form'); setError(''); }}>
            <span className="nav-icon">+</span>生成方案
          </button>
          <button className={`nav-item ${view === 'history' ? 'active' : ''}`} type="button" onClick={() => void loadHistory()}>
            <span className="nav-icon">◷</span>历史方案<span className="nav-count">{history.length}</span>
          </button>
        </nav>

        <div className="sidebar-note">
          <span className="note-label">免费 MVP</span>
          <strong>{progressText}</strong>
          <div className={`progress ${view !== 'form' ? 'progress-step-two' : ''}`}><span /></div>
          <p>不调用付费 API，不消耗即梦积分。提示词复制后由你在公司即梦中生成。</p>
        </div>
      </aside>

      <section className="workspace">
        {view !== 'canvas' && <Header view={view} form={form} plan={plan} onBack={() => setView('form')} />}
        {error && <p className="error-banner" role="alert">{error}</p>}

        {view === 'canvas' && <PlannerCanvas plan={plan} />}
        {view === 'form' && (
          <FormView form={form} setForm={setForm} loading={loading} onSubmit={submit} />
        )}
        {view === 'result' && plan && (
          <ResultView plan={plan} copied={copied} copyText={copyText} />
        )}
        {view === 'batch' && batchPlans.length > 0 && (
          <BatchView plans={batchPlans} onOpen={openPlan} />
        )}
        {view === 'history' && (
          <HistoryView history={history} loading={historyLoading} onOpen={openPlan} onNew={() => setView('form')} />
        )}
      </section>
    </main>
  );
}

function Header({ view, form, plan, onBack }: { view: View; form: ProductInput; plan: GeneratedPlan | null; onBack: () => void }) {
  if (view === 'history') {
    return <header className="topbar"><div><span className="eyebrow">素材数据库</span><h1>历史方案</h1><p>打开以前的方案，继续复制提示词或参考旧创意。</p></div><div className="status-chip"><span /> 数据库已连接</div></header>;
  }
  return (
    <header className="topbar">
      <div>
        <span className="eyebrow">{view === 'form' ? '新建创意任务' : '创意方案 · 免费生成'}</span>
        <h1>{view === 'form' ? '今天要做什么产品？' : plan?.direction.title}</h1>
        <p>{view === 'form' ? '用免费规则库组合出可直接复制到即梦的分镜与提示词。' : `${form.productName} · ${form.platform} · ${form.duration} · 真人 UGC`}</p>
      </div>
      {view === 'form' ? <div className="status-chip free-chip"><span /> 不调用付费 API</div> : <button className="secondary-button" type="button" onClick={onBack}>← 修改产品信息</button>}
    </header>
  );
}

function FormView({ form, setForm, loading, onSubmit }: { form: ProductInput; setForm: (form: ProductInput) => void; loading: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return (
    <div className="content-grid">
      <form className="form-card" onSubmit={onSubmit}>
        <div className="card-heading"><div><span className="step-number">01</span><h2>产品基础信息</h2></div><span className="required-note">* 为必填项</span></div>
        <div className="field-grid">
          {fields.map((field) => (
            <label className={field.key === 'sellingPoints' ? 'wide' : ''} key={field.key}>
              <span>{field.label} *</span>
              {field.key === 'sellingPoints' ? (
                <textarea value={form[field.key]} placeholder={field.hint} onChange={(event) => setForm({ ...form, [field.key]: event.target.value })} required />
              ) : (
                <input value={form[field.key]} placeholder={field.hint} onChange={(event) => setForm({ ...form, [field.key]: event.target.value })} required />
              )}
            </label>
          ))}
          <label><span>视频时长 *</span><select value={form.duration} onChange={(event) => setForm({ ...form, duration: event.target.value })}><option>12秒</option><option>15秒</option><option>20秒</option></select></label>
          <label><span>发布平台 *</span><select value={form.platform} onChange={(event) => setForm({ ...form, platform: event.target.value })}><option>抖音</option><option>小红书</option><option>快手</option></select></label>
          <label><span>人物版本</span><select value={form.genderPreference ?? 'auto'} onChange={(event) => setForm({ ...form, genderPreference: event.target.value, directionPreference: 'auto' })}><option value="auto">智能匹配</option><option value="male">男生版</option><option value="female">女生版</option></select></label>
          <label><span>开头方向</span><select value={directionOptions.some(([value]) => value === form.directionPreference) ? form.directionPreference : 'auto'} onChange={(event) => setForm({ ...form, directionPreference: event.target.value })}>{directionOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
          <label><span>生产方式</span><select value={form.outputMode ?? 'silent'} onChange={(event) => setForm({ ...form, outputMode: event.target.value as ProductInput['outputMode'] })}><option value="silent">无口播单条（推荐）</option><option value="silent_batch">无口播批量</option><option value="single">自然口播单条</option></select></label>
          {form.outputMode === 'silent_batch' && <label><span>本批数量</span><select value={form.batchCount ?? 3} onChange={event => setForm({ ...form, batchCount: Number(event.target.value) })}>{[3, 5, 10].map(count => <option key={count} value={count}>{count}条</option>)}</select></label>}
          <label><span>产品高度</span><select value={form.productHeight ?? '3'} onChange={event => setForm({ ...form, productHeight: event.target.value })}>{['2', '2.5', '3', '4', '5'].map(height => <option key={height} value={height}>{height}厘米</option>)}</select></label>
          <label><span>唯一一颗痣的位置</span><input maxLength={60} value={form.moleLocation ?? '嘴角旁'} onChange={event => setForm({ ...form, moleLocation: event.target.value })} /></label>
          <label className="wide"><span>指定开头字幕（单条可选）</span><input maxLength={60} value={form.customHook ?? ''} placeholder="留空自动选择未用过的新故事" onChange={event => setForm({ ...form, customHook: event.target.value })} /><small className="field-help">用过的字幕会拒绝再次生成；批量请留空。自定义字幕仍需自行核对场景是否对应。</small></label>
          <label className="wide"><span>我在别处做过的开头（可选）</span><textarea maxLength={4000} value={form.excludedHooks ?? ''} onChange={event => setForm({ ...form, excludedHooks: event.target.value })} placeholder="每行一个开头，用来排除相同文案" /><small className="field-help">此栏排除相同文字；同义情节需补充到故事库，不能只靠文字判断。</small></label>
        </div>
        <details className="reference-details">
          <summary>即梦参考素材编号（可选）</summary>
          <p>粘贴即梦中的 @编号；留空时生成普通提示词。</p>
          <div className="reference-grid">
            <label><span>人物定妆图参考</span><input value={form.personReference ?? ''} placeholder="同一人物的@编号" onChange={event => setForm({ ...form, personReference: event.target.value })} /></label>
            <label><span>产品参考</span><input value={form.productReference ?? ''} placeholder="例如：@8f34f2ad..." onChange={(event) => setForm({ ...form, productReference: event.target.value })} /></label>
            <label><span>痣位置参考</span><input value={form.moleReference ?? ''} placeholder="例如：@f486d4c7..." onChange={(event) => setForm({ ...form, moleReference: event.target.value })} /></label>
            <label><span>结痂参考</span><input value={form.scabReference ?? ''} placeholder="例如：@12a99eb2..." onChange={(event) => setForm({ ...form, scabReference: event.target.value })} /></label>
          </div>
        </details>
        <div className="form-footer">
          <p>从24种新情境随机选择，跨历史记录去重。不用换脸、换衣服冒充新故事；条件下候选不足时停止，不循环复用。</p>
          <button className="primary-button" type="submit" disabled={loading}><span>{loading ? '···' : '✦'}</span>{loading ? '正在组合方案' : form.outputMode === 'silent_batch' ? `生成 ${form.batchCount ?? 3} 条无口播方案` : '免费生成方案'}</button>
        </div>
      </form>

      <aside className="preview-card">
        <div className="preview-topline"><span>生成预览</span><span className="live-dot">免费规则库</span></div>
        <div className="phone-frame"><div className="phone-screen"><span className="vertical-copy">{form.duration}真人 UGC</span><div className="subject-shape"><span /></div><div className="caption-lines"><b>{form.productName || '产品名称'}</b><span>{form.audience || '目标人群'}</span></div><div className="timeline"><span /></div></div></div>
        <h3>当前生产规则 · 9月7日更新</h3>
        <ul>{productionRules.map(rule => <li key={rule} style={{ marginBottom: '12px', lineHeight: 1.7 }}>{rule}</li>)}</ul>
        <details><summary>本次即梦学习记录</summary><p>{jimengLearning.scope}</p><p>{jimengLearning.style}</p><p>已做过，不再照搬：{jimengLearning.alreadyMade.join('、')}。</p></details>
      </aside>
    </div>
  );
}

function BatchView({ plans, onOpen }: { plans: GeneratedPlan[]; onOpen: (plan: GeneratedPlan) => void }) {
  return (
    <section className="batch-panel">
      <div className="batch-heading"><div><span className="eyebrow">无口播批量素材</span><h2>已生成 {plans.length} 条真人画面方案</h2><p>每条都能单独打开，复制 6 个镜头的即梦提示词。字幕是开头主角，不需要口播。</p></div><span className="batch-free">不调用 API</span></div>
      <div className="batch-list">{plans.map((item, index) => (
        <article className="batch-card" key={item.id}>
          <span className="batch-number">{String(index + 1).padStart(2, '0')}</span>
          <div><span className="result-label">开头字幕</span><h3>{item.script[0]?.text.replace('字幕：', '')}</h3><p>{item.direction.summary}</p><div className="summary-tags">{item.direction.tags.map((tag) => <span key={tag}>{tag}</span>)}</div></div>
          <button type="button" className="copy-button" onClick={() => onOpen(item)}>打开提示词 →</button>
        </article>
      ))}</div>
    </section>
  );
}

function ResultView({ plan, copied, copyText }: { plan: GeneratedPlan; copied: string; copyText: (label: string, text: string) => Promise<void> }) {
  const scriptText = plan.script.map((line) => `${line.time} ${line.label}：${line.text}`).join('\n');
  const showReference = (value?: string) => value ? (value.startsWith('@') ? value : `@${value}`) : '';
  const usedReferences = [
    plan.input.productReference ? `产品${showReference(plan.input.productReference)}` : '',
    plan.input.moleReference ? `痣${showReference(plan.input.moleReference)}` : '',
    plan.input.scabReference ? `结痂${showReference(plan.input.scabReference)}` : '',
  ].filter(Boolean);
  const bgmText = plan.bgm ? [
    `情绪：${plan.bgm.mood}`,
    `剪映搜索：${plan.bgm.searchKeywords.join(' / ')}`,
    `音量：${plan.bgm.volume}`,
    `卡点：${plan.bgm.timing}`,
  ].join('\n') : '';
  const allCopyText = [
    `【${plan.input.productName}｜${plan.input.duration}精简版】`,
    '统一要求：UGC真实感，中景构图、轻微手持晃动，禁止变焦；同一人物；一个镜头只做一个动作。',
    usedReferences.length ? `已使用参考素材：${usedReferences.join('；')}` : '参考素材：在即梦中引用同一人物图和产品图；真实阶段记录另行剪辑。',
    '',
    ...plan.shots.flatMap((shot, index) => [`${index + 1}. ${shot.time}｜${shot.name}`, shot.video, '']),
  ].join('\n');
  return (
    <div className="result-layout">
      <section className="result-summary">
        <div className="summary-main"><span className="result-label">01 · 爆款方向</span><h2>{plan.direction.title}</h2><p>{plan.direction.summary}</p><div className="summary-tags">{plan.direction.tags.map((tag) => <span key={tag}>{tag}</span>)}</div></div>
        <div className="score-card"><strong>草稿</strong><span>待实际投放验证</span><small>{plan.ruleVersion || '旧版历史方案'}</small></div>
      </section>
      {plan.noveltyNote && <p className="compliance-note">{plan.noveltyNote}</p>}

      {plan.characterPrompt && <section className="script-card">
        <div className="section-heading"><div><span className="result-label">先锁定人物</span><h2>人物定妆图提示词</h2><p>复制给GPT生图，得到图片后上传公司即梦；这不是已生成的图片。</p></div><button type="button" className="copy-button" onClick={() => copyText('character', plan.characterPrompt!)}>{copied === 'character' ? '已复制' : '复制生图提示词'}</button></div>
        <p>{plan.characterPrompt}</p>
      </section>}

      <section className="copy-all-card">
        <div className="section-heading"><div><span className="result-label">精简版一键复制</span><h2>只保留镜头动作和必要限制</h2><p>减少无关形容词，让即梦一次只理解一个动作。</p></div><button className="copy-all-button" type="button" onClick={() => copyText('all', allCopyText)}>{copied === 'all' ? '✓ 全部已复制' : '复制精简版'}</button></div>
        <textarea className="copy-all-area" aria-label="完整方案一键复制内容" value={allCopyText} readOnly spellCheck={false} />
      </section>

      <section className="insight-grid">
        <article><span className="result-label">视频标题</span>{plan.titleOptions.map((title, index) => <p key={title}><b>{index + 1}</b>{title}</p>)}</article>
        <article><span className="result-label">用户痛点</span><p className="pain-copy">{plan.painAnalysis}</p></article>
      </section>

      <section className="script-card">
        <div className="section-heading"><div><span className="result-label">02 · {plan.input.duration}脚本</span><h2>{plan.input.outputMode === 'single' ? '自然口播' : '后期字幕（剪映添加）'}</h2></div><button className="copy-button" type="button" onClick={() => copyText('script', scriptText)}>{copied === 'script' ? '已复制' : '复制脚本'}</button></div>
        <div className="script-lines">{plan.script.map((line) => <p key={line.time}><span>{line.time}</span><b>{line.label}：</b>{line.text}</p>)}</div>
      </section>

      {plan.voicePrompt && <section className="script-card"><div className="section-heading"><h2>真人感声音提示词</h2><button type="button" className="copy-button" onClick={() => copyText('voice', plan.voicePrompt!)}>{copied === 'voice' ? '已复制' : '复制声音提示词'}</button></div><p>{plan.voicePrompt}</p></section>}

      {plan.bgm && <section className="bgm-card">
        <div className="section-heading"><div><span className="result-label">BGM · 自动匹配</span><h2>{plan.bgm.mood}</h2><p>在剪映音乐库搜索下面的关键词，优先选节奏清楚、无人声或弱人声版本。</p></div><button className="copy-button" type="button" onClick={() => copyText('bgm', bgmText)}>{copied === 'bgm' ? '已复制' : '复制BGM建议'}</button></div>
        <div className="bgm-grid">
          <div><b>搜索关键词</b><p>{plan.bgm.searchKeywords.map((keyword) => <span key={keyword}>{keyword}</span>)}</p></div>
          <div><b>音量</b><p>{plan.bgm.volume}</p></div>
          <div><b>卡点方法</b><p>{plan.bgm.timing}</p></div>
        </div>
      </section>}

      <section className="shots-section">
        <div className="section-heading"><div><span className="result-label">03‑05 · 分镜与即梦提示词</span><h2>按即梦工作流拆成 {plan.shots.length} 个短镜头</h2></div><div className="jimeng-presets">{plan.presets.map((preset) => <span key={preset}>{preset}</span>)}</div></div>
        <div className="shot-list">
          {plan.shots.map((shot, index) => (
            <article className="shot-card" key={`${shot.time}-${shot.name}`}>
              <div className="shot-index"><strong>{String(index + 1).padStart(2, '0')}</strong><span>{shot.time}</span></div>
              <div className="shot-content"><div className="shot-title"><div><h3>{shot.name}</h3><span>{shot.purpose}</span></div><span className="duration-tag">{shot.seconds}</span></div>
                {shot.storyboardImage && <div className="storyboard-reference"><img src={shot.storyboardImage} alt={`${shot.name}人物场景分镜图`} /><div><b>人物场景分镜图</b><p>{shot.storyboardNote} 同一套六图保持同一人物。</p></div></div>}
                <div className="prompt-grid">
                  <div className="prompt-box"><div><b>图片提示词</b><button type="button" onClick={() => copyText(`image-${index}`, shot.image)}>{copied === `image-${index}` ? '已复制' : '复制'}</button></div><p>{shot.image}</p></div>
                  <div className="prompt-box video-prompt"><div><b>视频提示词</b><button type="button" onClick={() => copyText(`video-${index}`, shot.video)}>{copied === `video-${index}` ? '已复制' : '复制'}</button></div><p>{shot.video}</p></div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="bottom-result-grid">
        <article className="negative-card"><div className="section-heading"><div><span className="result-label">06 · 负面提示词</span><h2>即梦通用排除项</h2></div><button className="copy-button" type="button" onClick={() => copyText('negative', plan.negativePrompt)}>{copied === 'negative' ? '已复制' : '复制'}</button></div><p>{plan.negativePrompt}。</p><div className="compliance-note">{plan.complianceNote}</div></article>
        <article className="editing-card"><span className="result-label">剪辑建议</span><h2>{plan.input.duration}节奏</h2><ol>{plan.editingTips.map((tip, index) => <li key={tip}><b>节奏 {index + 1}</b>{tip}</li>)}</ol></article>
      </section>
    </div>
  );
}

function HistoryView({ history, loading, onOpen, onNew }: { history: GeneratedPlan[]; loading: boolean; onOpen: (plan: GeneratedPlan) => void; onNew: () => void }) {
  if (loading) return <section className="history-state"><span className="loading-mark">✦</span><h2>正在读取历史方案</h2><p>请稍候。</p></section>;
  if (!history.length) return <section className="history-state"><span className="empty-mark">◷</span><h2>还没有历史方案</h2><p>生成第一个方案后，记录会自动出现在这里。</p><button className="primary-button" type="button" onClick={onNew}>创建第一个方案</button></section>;
  return (
    <section className="history-panel">
      <div className="history-toolbar"><p>共 {history.length} 条记录，按生成时间倒序排列。</p><button className="primary-button" type="button" onClick={onNew}>+新建方案</button></div>
      <div className="history-list">{history.map((item) => (
        <button className="history-card" type="button" key={item.id} onClick={() => onOpen(item)}>
          <div className="history-date"><strong>{new Date(item.createdAt).getDate().toString().padStart(2, '0')}</strong><span>{new Intl.DateTimeFormat('zh-CN', { month: 'short' }).format(item.createdAt)}</span></div>
          <div className="history-copy"><span>{item.input.category} · {item.input.platform}</span><h2>{item.direction.title}</h2><p>{item.input.productName} · {item.input.audience} · {item.input.duration}</p></div>
          <div className="history-meta"><span>{new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' }).format(item.createdAt)}</span><b>打开 →</b></div>
        </button>
      ))}</div>
    </section>
  );
}
