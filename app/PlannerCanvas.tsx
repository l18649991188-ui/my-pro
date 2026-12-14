'use client';

import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import type { GeneratedPlan } from '@/lib/plan-types';

type AssetKind = 'person' | 'product' | 'mole' | 'scab';
type Asset = { id: string; kind: AssetKind; name: string; src?: string };
type CanvasShot = {
  id: string;
  name: string;
  seconds: number;
  purpose: string;
  scene: string;
  wardrobe: string;
  hair: string;
  caption: string;
  prompt: string;
  assetIds: string[];
};

const assetLabels: Record<AssetKind, string> = {
  person: '人物', product: '产品', mole: '痣位置', scab: '结痂',
};

const defaultAssets: Asset[] = [
  { id: 'person-main', kind: 'person', name: '主角定妆照' },
  { id: 'product-main', kind: 'product', name: '3cm 产品图' },
  { id: 'mole-main', kind: 'mole', name: '唯一一颗痣' },
  { id: 'scab-main', kind: 'scab', name: '结痂状态图' },
];

const defaultShots: CanvasShot[] = [
  { id: 'hook', name: '开头钩子', seconds: 3, purpose: '用一个真实小动作暴露困扰', scene: '白天户外约会场景', wardrobe: '浅色日常上衣', hair: '漫画刘海自然披发', caption: '都当妈了，还跟这点事较劲？', prompt: 'UGC真实感，中景固定镜头，禁止变焦。一阵自然风吹开女生额前刘海，露出眉毛上方唯一一颗痣。女生娇羞地“啊”一声，下意识抬手挡住额头。只做这一个动作，痣的位置、大小和形态不变。', assetIds: ['person-main', 'mole-main'] },
  { id: 'product', name: '展示产品', seconds: 2, purpose: '产品只出现1—2秒', scene: '卧室梳妆台', wardrobe: '米色居家上衣', hair: '披发整理到肩后', caption: '', prompt: 'UGC真实感，中景正视固定镜头。女生从桌面拿起高约3厘米、宽约1.5厘米的产品，向镜头自然展示1.5秒后放回桌面。不说话，不夸张晃动；产品外观、比例和标签保持不变。', assetIds: ['person-main', 'product-main'] },
  { id: 'apply', name: '精准点涂', seconds: 3, purpose: '点涂镜头不出现产品瓶', scene: '卧室梳妆台镜前', wardrobe: '米色居家上衣', hair: '头发别到耳后露出痣', caption: '', prompt: 'UGC真实感，中景正视固定镜头，禁止变焦。女生拿着尖尖的牙签，末端蘸有少量浓稠乳白色膏体，精准点在唯一一颗痣上，最后膏体完整覆盖整颗痣。画面不出现产品瓶，不做痣的微距特写。', assetIds: ['person-main', 'mole-main'] },
  { id: 'observe', name: '观察结痂', seconds: 2, purpose: '用换装表现时间经过', scene: '白天卫生间镜前', wardrobe: '浅蓝色针织家居服', hair: '低马尾，完整露出痣的位置', caption: '过了几天，我又照了照镜子', prompt: 'UGC真实感，中景固定镜头。数日后，同一女生换浅蓝色针织家居服，梳低马尾，在卫生间镜前微微侧头观察同一位置的浅棕色干燥痂皮。只观察，不触碰；痂皮大小和位置不变。', assetIds: ['person-main', 'scab-main'] },
  { id: 'peel', name: '揭下痂皮', seconds: 3, purpose: '动作自然，避免血腥微距', scene: '午后卧室窗边', wardrobe: '白色圆领休闲上衣', hair: '蓬松丸子头，额前碎发自然', caption: '', prompt: 'UGC真实感，中景固定镜头。同一女生换白色圆领上衣、扎蓬松丸子头，在卧室窗边用拇指和食指轻轻捏住痂皮翘起的边缘，自然揭下。揭开后只留下很浅的新皮印子，此后画面不得再出现痣。无血、无伤口、无夸张特写。', assetIds: ['person-main', 'scab-main'] },
  { id: 'finish', name: '展示完整皮肤', seconds: 2, purpose: '回到自然生活状态收尾', scene: '傍晚小区散步', wardrobe: '浅绿色休闲外套', hair: '自然高马尾', caption: '终于不用再躲镜头了', prompt: 'UGC真实感，中景轻微手持镜头。同一女生换浅绿色休闲外套、扎自然高马尾，在小区散步时正视镜头轻松微笑。原来痣的位置呈正常完整皮肤，只允许很浅的新皮印子，画面不得再次出现痣。', assetIds: ['person-main'] },
];

const storageKey = 'shichuang-planner-canvas-v1';

export default function PlannerCanvas({ plan }: { plan: GeneratedPlan | null }) {
  const [shots, setShots] = useState<CanvasShot[]>(defaultShots);
  const [assets, setAssets] = useState<Asset[]>(defaultAssets);
  const [selectedId, setSelectedId] = useState(defaultShots[0].id);
  const [assetFilter, setAssetFilter] = useState<AssetKind | 'all'>('all');
  const [projectName, setProjectName] = useState('点痣膏 · 真人无口播素材');
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return;
    try {
      const data = JSON.parse(raw) as { shots?: CanvasShot[]; assets?: Asset[]; projectName?: string };
      if (data.shots?.length) setShots(data.shots);
      if (data.assets?.length) setAssets(data.assets);
      if (data.projectName) setProjectName(data.projectName);
    } catch { /* 忽略损坏的本地草稿 */ }
  }, []);

  const selected = shots.find((shot) => shot.id === selectedId) ?? shots[0];
  const totalSeconds = shots.reduce((sum, shot) => sum + shot.seconds, 0);
  const filteredAssets = assetFilter === 'all' ? assets : assets.filter((asset) => asset.kind === assetFilter);
  const exportText = useMemo(() => [
    `【${projectName}｜${totalSeconds}秒】`,
    '统一要求：9:16竖屏，UGC真人真实感，同一人物，中景固定镜头，禁止变焦；全片脸上只出现一颗痣。',
    '',
    ...shots.flatMap((shot, index) => [
      `${index + 1}. ${shot.name}｜${shot.seconds}秒`,
      `场景：${shot.scene}；服装：${shot.wardrobe}；发型：${shot.hair}`,
      shot.caption ? `后期字幕：${shot.caption}` : '',
      `即梦提示词：${shot.prompt}`,
      '',
    ].filter(Boolean)),
  ].join('\n'), [projectName, shots, totalSeconds]);

  function patchSelected(patch: Partial<CanvasShot>) {
    setShots((current) => current.map((shot) => shot.id === selected.id ? { ...shot, ...patch } : shot));
  }

  function moveShot(direction: -1 | 1) {
    setShots((current) => {
      const index = current.findIndex((shot) => shot.id === selected.id);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= current.length) return current;
      const copy = [...current];
      [copy[index], copy[next]] = [copy[next], copy[index]];
      return copy;
    });
  }

  function addShot() {
    const shot: CanvasShot = { id: `shot-${Date.now()}`, name: '新镜头', seconds: 2, purpose: '补充过渡画面', scene: '居家真实场景', wardrobe: '日常服装', hair: '自然发型', caption: '', prompt: 'UGC真实感，中景固定镜头，禁止变焦。一个镜头只完成一个清晰动作。', assetIds: ['person-main'] };
    setShots((current) => [...current, shot]);
    setSelectedId(shot.id);
  }

  function removeShot() {
    if (shots.length <= 1) return;
    const index = shots.findIndex((shot) => shot.id === selected.id);
    const next = shots.filter((shot) => shot.id !== selected.id);
    setShots(next);
    setSelectedId(next[Math.max(0, index - 1)].id);
  }

  function toggleAsset(assetId: string) {
    const next = selected.assetIds.includes(assetId) ? selected.assetIds.filter((id) => id !== assetId) : [...selected.assetIds, assetId];
    patchSelected({ assetIds: next });
  }

  function uploadAsset(event: ChangeEvent<HTMLInputElement>, kind: AssetKind) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const asset: Asset = { id: `asset-${Date.now()}`, kind, name: file.name, src: String(reader.result) };
      setAssets((current) => [...current, asset]);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  }

  function importPlan() {
    if (!plan) return;
    setProjectName(`${plan.input.productName} · ${plan.direction.title}`);
    setShots(plan.shots.map((shot, index) => ({
      id: `plan-${plan.id}-${index}`,
      name: shot.name,
      seconds: Number.parseFloat(shot.seconds) || 2,
      purpose: shot.purpose,
      scene: index < 3 ? '按生成方案场景' : ['卫生间镜前', '卧室窗边', '自然户外'][Math.min(index - 3, 2)],
      wardrobe: index < 3 ? '同一套日常服装' : ['浅蓝色家居服', '白色休闲上衣', '浅绿色外套'][Math.min(index - 3, 2)],
      hair: index < 3 ? '保持人物一致' : ['低马尾', '丸子头', '高马尾'][Math.min(index - 3, 2)],
      caption: plan.script[index]?.text?.replace('字幕：', '') ?? '',
      prompt: shot.video,
      assetIds: index === 1 ? ['person-main', 'product-main'] : index >= 3 && index <= 4 ? ['person-main', 'scab-main'] : ['person-main', 'mole-main'],
    })));
    setSelectedId(`plan-${plan.id}-0`);
  }

  function saveCanvas() {
    window.localStorage.setItem(storageKey, JSON.stringify({ shots, assets, projectName }));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1600);
  }

  async function copyAll() {
    await navigator.clipboard.writeText(exportText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <section className="planner-shell">
      <header className="planner-toolbar">
        <div className="planner-title"><span className="eyebrow">策划与素材编排画布</span><input aria-label="项目名称" value={projectName} onChange={(event) => setProjectName(event.target.value)} /></div>
        <div className="planner-actions">
          {plan && <button type="button" className="secondary-button" onClick={importPlan}>导入刚生成的方案</button>}
          <span className="duration-pill">{shots.length} 镜头 · {totalSeconds}秒</span>
          <button type="button" className="secondary-button" onClick={saveCanvas}>{saved ? '已保存' : '保存草稿'}</button>
          <button type="button" className="primary-button compact" onClick={copyAll}>{copied ? '已复制' : '一键复制全部'}</button>
        </div>
      </header>

      <div className="planner-grid">
        <aside className="asset-panel">
          <div className="panel-heading"><div><b>素材库</b><small>点击素材加入当前镜头</small></div></div>
          <div className="asset-tabs">
            <button className={assetFilter === 'all' ? 'active' : ''} onClick={() => setAssetFilter('all')}>全部</button>
            {(Object.keys(assetLabels) as AssetKind[]).map((kind) => <button className={assetFilter === kind ? 'active' : ''} onClick={() => setAssetFilter(kind)} key={kind}>{assetLabels[kind]}</button>)}
          </div>
          <div className="asset-list">
            {filteredAssets.map((asset) => <button type="button" key={asset.id} onClick={() => toggleAsset(asset.id)} className={`asset-tile ${selected.assetIds.includes(asset.id) ? 'selected' : ''}`}>
              {asset.src ? <img src={asset.src} alt={asset.name} /> : <span className={`asset-placeholder ${asset.kind}`}>{assetLabels[asset.kind].slice(0, 1)}</span>}
              <span><b>{asset.name}</b><small>{assetLabels[asset.kind]}参考</small></span>
              <i>{selected.assetIds.includes(asset.id) ? '✓' : '+'}</i>
            </button>)}
          </div>
          <div className="upload-grid">
            {(Object.keys(assetLabels) as AssetKind[]).map((kind) => <label className="upload-button" key={kind}>+ 上传{assetLabels[kind]}图<input type="file" accept="image/*" onChange={(event) => uploadAsset(event, kind)} /></label>)}
          </div>
          <p className="asset-note">产品按真实约3cm编排；前后状态图只保留同一位置的一颗痣。</p>
        </aside>

        <main className="board-panel">
          <div className="board-top"><div><b>镜头流程</b><small>点选卡片后在右侧修改</small></div><button type="button" onClick={addShot}>＋ 添加镜头</button></div>
          <div className="story-flow">
            {shots.map((shot, index) => <article key={shot.id} className={`story-card ${selected.id === shot.id ? 'selected' : ''}`} onClick={() => setSelectedId(shot.id)}>
              <div className="story-preview">
                <span className="story-number">{String(index + 1).padStart(2, '0')}</span>
                <div className="mock-person"><span /></div>
                {shot.caption && <b>{shot.caption}</b>}
                <small>{shot.seconds}s</small>
              </div>
              <h3>{shot.name}</h3>
              <p>{shot.scene}</p>
              <div className="asset-dots">{shot.assetIds.map((id) => { const asset = assets.find((item) => item.id === id); return asset ? <span title={asset.name} key={id}>{assetLabels[asset.kind].slice(0, 1)}</span> : null; })}</div>
            </article>)}
          </div>
          <div className="timeline-bar">
            {shots.map((shot) => <button key={shot.id} onClick={() => setSelectedId(shot.id)} className={selected.id === shot.id ? 'active' : ''} style={{ flexGrow: shot.seconds }}><span>{shot.name}</span><small>{shot.seconds}s</small></button>)}
          </div>
          <div className="board-notes">
            <b>连续性检查</b>
            <span>同一人物</span><span>只出现一颗痣</span><span>产品约3cm</span><span>后三幕换装换发型</span><span>点涂镜头不露产品</span>
          </div>
        </main>

        <aside className="inspector-panel">
          <div className="panel-heading"><div><b>镜头 {shots.findIndex((shot) => shot.id === selected.id) + 1}</b><small>{selected.purpose}</small></div><div className="move-actions"><button onClick={() => moveShot(-1)}>←</button><button onClick={() => moveShot(1)}>→</button></div></div>
          <label><span>镜头名称</span><input value={selected.name} onChange={(event) => patchSelected({ name: event.target.value })} /></label>
          <div className="two-fields"><label><span>时长</span><input type="number" min="1" max="10" value={selected.seconds} onChange={(event) => patchSelected({ seconds: Number(event.target.value) || 1 })} /></label><label><span>作用</span><input value={selected.purpose} onChange={(event) => patchSelected({ purpose: event.target.value })} /></label></div>
          <label><span>场景</span><input value={selected.scene} onChange={(event) => patchSelected({ scene: event.target.value })} /></label>
          <label><span>服装</span><input value={selected.wardrobe} onChange={(event) => patchSelected({ wardrobe: event.target.value })} /></label>
          <label><span>发型</span><input value={selected.hair} onChange={(event) => patchSelected({ hair: event.target.value })} /></label>
          <label><span>后期字幕</span><textarea value={selected.caption} placeholder="无字幕可留空" onChange={(event) => patchSelected({ caption: event.target.value })} /></label>
          <label><span>即梦视频提示词</span><textarea className="prompt-editor" value={selected.prompt} onChange={(event) => patchSelected({ prompt: event.target.value })} /></label>
          <div className="linked-assets"><span>已关联素材</span><div>{selected.assetIds.map((id) => <button key={id} onClick={() => toggleAsset(id)}>{assets.find((asset) => asset.id === id)?.name} ×</button>)}</div></div>
          <button type="button" className="delete-shot" onClick={removeShot}>删除当前镜头</button>
        </aside>
      </div>
    </section>
  );
}
