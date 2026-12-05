// Sinh câu NGHE N1: transcript bắt buộc, audio_url null (thu âm sau).
// - 20 câu 聞き取り: chọn đúng câu vừa nghe giữa 3 câu nhiễu gần giống (chung danh từ, dài tương đương).
// - 10 hội thoại tay (課題理解/ポイント理解): 2 người, câu hỏi suy luận.
// Dùng: node scripts/gen-n1-listening.mjs [so-cau-auto]
// Ra: data/seed-n1-listening.json (chua nhap bank chinh — dry-run truoc)
import fs from "node:fs";
import kuromoji from "kuromoji";
import { loadGlossMap, viOf, glossTag } from "./gloss.mjs";

const glossMap = loadGlossMap();
const N_AUTO = Number(process.argv[2]) || 20;
const pairs = JSON.parse(fs.readFileSync("data/bank-pairs.json", "utf8"));

const tokenizer = await new Promise((res, rej) =>
  kuromoji.builder({ dicPath: "node_modules/kuromoji/dict" }).build((e, t) => (e ? rej(e) : res(t))));

const NOUN_OK = (t) => String(t.pos || "").startsWith("名詞")
  && t.surface_form.length >= 2 && !/[A-Za-z0-9]/.test(t.surface_form)
  && !/^(こと|もの|ため|よう|ほう|とき|ところ|はず|わけ)$/.test(t.surface_form);

// Câu ngắn Tanaka (trung vị ~10 ký tự) → ghép 3 câu chung danh từ thành đoạn nghe
// 45-110 ký tự; câu hỏi: chọn câu CÓ trong đoạn (kỹ năng bắt chi tiết).
const cands = [];
for (const p of pairs) {
  const jp = String(p.jp || "").replace(/[「」『』]/g, "").trim();
  if (jp.length < 15 || jp.length > 40) continue;
  if (/[A-Za-z]/.test(jp)) continue;
  const toks = tokenizer.tokenize(jp);
  const nouns = [...new Set(toks.filter(NOUN_OK).map((t) => t.surface_form))];
  if (nouns.length < 1) continue;
  cands.push({ jp, en: p.en, nouns: new Set(nouns) });
}
console.log(`cau ngan dung duoc: ${cands.length}/${pairs.length}`);

const out = [];
const used = new Set();
for (const c of [...cands].sort(() => Math.random() - 0.5)) {
  if (out.length >= N_AUTO) break;
  if (used.has(c.jp)) continue;
  const sharers = cands.filter((o) => o.jp !== c.jp && !used.has(o.jp)
    && [...c.nouns].some((n) => o.nouns.has(n)));
  if (sharers.length < 5) continue;
  const shuffled = [...sharers].sort(() => Math.random() - 0.5);
  // 2 câu ghép cùng + 3 câu nhiễu (đều chung danh từ, dài tương đương)
  const companions = shuffled.slice(0, 2);
  const distract = shuffled.slice(2).filter((o) => Math.abs(o.jp.length - c.jp.length) <= 10).slice(0, 3);
  if (distract.length < 3) continue;
  const parts = [c, ...companions].sort(() => Math.random() - 0.5).map((o) => o.jp);
  const transcript = parts.join("");
  const choices = [...distract.map((o) => o.jp), c.jp].sort(() => Math.random() - 0.5);
  if (new Set(choices).size < 4) continue; // câu trùng văn bản trong bank → bỏ
  used.add(c.jp);
  companions.forEach((o) => used.add(o.jp));
  distract.forEach((o) => used.add(o.jp));
  const s = viOf(glossMap, c.en);
  out.push({
    id: `li-k${out.length + 1}`,
    level: "N1",
    section: "listening",
    qtype: "choice",
    mondai: "聞き取り",
    stem: `（問${out.length + 1}）音声の内容と合っている文はどれか。`,
    choices,
    answer: choices.indexOf(c.jp),
    transcript,
    audio_url: null,
    explanation_vi: `${c.jp} (${s.text})`,
    tags: ["kikitori", "bank:tanaka", glossTag(s.isVi)],
  });
}

// Hội thoại biên soạn tay (N1: suy luận ý định/lý do, không hỏi lại nguyên văn)
const DIALOGUES = [
  { t: "M: 会議の資料、全部で30ページもあるんですが、明日の朝までに目を通しておいてもらえますか。\nW: すみません、今日はもう予定がいっぱいで。概要だけでもまとめていただけると助かるんですが。\nM: わかりました。要点だけ1ページにまとめて、今夜メールします。",
    q: "男の人はこれから何をしますか。", ch: ["30ページの資料を読む", "要点を1ページにまとめて送る", "会議を明日に延ばす", "概要の説明を断る"], a: 1,
    ex: "男は「要点だけ1ページにまとめて、今夜メールします」と約束した。" },
  { t: "W: 先生、先週休んだ分の補講なんですが、来週の水曜では間に合いませんか。\nM: 水曜は会議が入っていてね。木曜の午後なら空いているが、君の都合はどうかな。\nW: 木曜は部活の試合があるんです。金曜の午前ではだめでしょうか。\nM: 金曜の午前なら大丈夫だよ。",
    q: "補講はいつになりましたか。", ch: ["水曜の午後", "木曜の午後", "金曜の午前", "まだ決まっていない"], a: 2,
    ex: "水曜は先生が×、木曜は学生が×、金曜の午前で合意した。" },
  { t: "M: この企画書、数字の裏付けが弱いな。先月の販売データを加えて、説得力を高められないか。\nW: わかりました。ただ、データを全部載せると20ページを超えてしまいますが。\nM: いや、全部はいらない。要点に関わる部分だけ抜き出してくれればいい。",
    q: "男の人が求めているのは何ですか。", ch: ["データを全部載せること", "要点のデータだけ抜き出すこと", "企画書を短くすること", "販売データを集め直すこと"], a: 1,
    ex: "「要点に関わる部分だけ抜き出してくれればいい」が指示の核心。" },
  { t: "W: 引っ越しの見積もりを2社に頼んだんですが、A社は安い代わりに日程が合わず、B社は高いけど希望日に来てくれるんです。\nM: 日程が合わないと、結局ホテル代がかかるよ。長い目で見ればB社のほうが得じゃないか。\nW: そうですよね。じゃあB社にお願いします。",
    q: "女の人はどうすることにしましたか。", ch: ["A社に頼む", "B社に頼む", "両社とも断る", "日程を延ばす"], a: 1,
    ex: "ホテル代を考えるとB社が得、という助言を受け入れた。" },
  { t: "M: 図書館の本を返すのを忘れていて、延滞金が500円かかってしまったんです。\nW: 500円ならまだいいよ。私なんて1か月も延滞して、貸し出し停止になったことがあるんだから。\nM: え、そんな罰則があるんですか。気をつけます。",
    q: "女の人が言いたいことは何ですか。", ch: ["500円は高すぎる", "自分よりましだと思いなさい", "貸し出し停止は厳しすぎる", "図書館を利用するな"], a: 1,
    ex: "自分の失敗談で「500円ならまだいい」と慰めている。" },
  { t: "W: 新しいパソコンを買いたいんですが、軽いのと性能がいいのと、どちらを優先すべきでしょうか。\nM: 持ち歩くことが多いなら軽さだね。ただ、動画編集をするなら性能は譲れないよ。\nW: 持ち歩きはほとんどしないので、性能重視で選びます。",
    q: "女の人はどんなパソコンを選びますか。", ch: ["軽いもの", "性能がいいもの", "安いもの", "小さいもの"], a: 1,
    ex: "持ち歩かない→軽さ不要→性能重視、という結論。" },
  { t: "M: 健康診断の結果、コレステロール値が高いって出てしまって。\nW: それは心配ね。でも、薬に頼る前に、まず食生活を見直してみたら。3か月続けて変わらなければ、受診すればいいわ。\nM: そうですね。まずは自分で努力してみます。",
    q: "女の人が勧めているのは何ですか。", ch: ["すぐに薬を飲むこと", "まず食生活を見直すこと", "すぐに受診すること", "運動を始めること"], a: 1,
    ex: "「薬に頼る前に、まず食生活を見直して」が助言。" },
  { t: "W: 旅行の計画を立てているんですが、3泊4日で京都と奈良を回りたいんです。\nM: 欲張りすぎだよ。移動だけで半日つぶれるんだから、どちらかに絞ったほうが楽しめるよ。\nW: 確かにそうですね。じゃあ今回は京都だけにします。",
    q: "女の人が京都だけに行くことにした理由は何ですか。", ch: ["移動に時間がかかるから", "奈良に興味がないから", "日程が延びたから", "費用が高いから"], a: 0,
    ex: "移動だけで半日つぶれるから、どちらかに絞ったほうがいい、という助言に従った。" },
  { t: "M: 部長、来週の出張に同行させていただけないでしょうか。\nW: 君の今の仕事が片付くならいいけど、納期は大丈夫なの。\nM: 納期には間に合うよう、残業してでも仕上げます。\nW: そこまで言うなら、許可しましょう。",
    q: "女の人が同行を許可した理由は何ですか。", ch: ["人手が足りないから", "男の人が納期を守ると約束したから", "出張先が近いから", "部長が頼まれたから"], a: 1,
    ex: "納期を守る約束を条件に許可した。" },
  { t: "W: この店のケーキはおいしいと評判ですが、値段が少し高めですよね。\nM: 確かに安くはないけど、材料にこだわっているからね。安さだけ求めるなら、駅前の店のほうがいいよ。\nW: 材料にこだわっているなら納得です。今日はここで買います。",
    q: "女の人が納得した理由は何ですか。", ch: ["材料にこだわっているから", "値段が安いから", "駅前より近いから", "評判がいいから"], a: 0,
    ex: "材料へのこだわりを知って納得し、この店で買うことにした。" },
];
DIALOGUES.forEach((d, i) => {
  out.push({
    id: `li-d${i + 1}`,
    level: "N1",
    section: "listening",
    qtype: "choice",
    mondai: i % 2 ? "ポイント理解" : "課題理解",
    stem: d.q,
    choices: d.ch,
    answer: d.a,
    transcript: d.t,
    audio_url: null,
    explanation_vi: d.ex,
    tags: ["dialogue", "bank:curated", "gloss:vi"],
  });
});

fs.writeFileSync("data/seed-n1-listening.json", JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${out.length} cau nghe (auto ${out.filter((q) => q.id.startsWith("li-k")).length} + hoi thoai ${DIALOGUES.length}) → data/seed-n1-listening.json`);
