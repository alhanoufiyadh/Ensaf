// Keyword lists for the complaint analysis in languages other than Arabic and English. Same idea as the Arabic and
// English lists in analyze.ts: fixed words, no service call. Words are lowercase; ambiguous words (for example a bare
// "ticket", which also means a support ticket) are left out on purpose.
import type { CategoryCode, SectorCode, SubCode } from "./dictionary";

export type ForeignTerms = {
  sector: Record<SectorCode, string[]>;
  category: Record<CategoryCode, string[]>;
  sub: Partial<Record<SubCode, string[]>>;
  date: RegExp; amount: RegExp; contacted: RegExp; impact: RegExp;
};

const ko: ForeignTerms = {
  sector: { TELECOM: ["인터넷", "통신", "데이터", "요금제", "휴대폰", "휴대전화", "와이파이", "통화", "유심"], ENERGY: ["전기", "정전", "가스", "전력", "계량기"], WATER: ["수도", "누수", "수압", "하수"], TRANSPORT: ["항공", "비행기", "항공권", "수하물", "기차", "버스", "택시", "공항"], ECOMMERCE: ["주문", "배송", "택배", "상품", "반품", "쇼핑몰"], BANKING: ["은행", "계좌", "카드", "송금", "대출", "이체"] },
  category: { BILLING: ["청구", "요금", "환불", "결제", "이중", "금액", "차감"], OUTAGE: ["중단", "정전", "불통", "작동하지", "연결되지"], QUALITY: ["느리", "속도", "불안정", "끊김", "품질"], CONTRACT: ["계약", "가입", "갱신", "해지", "약관", "위약금"], SUPPORT: ["고객센터", "상담", "응답", "무시", "불친절", "직원"], DELAY: ["지연", "도착하지", "기다", "미배송"], SAFETY: ["위험", "사기", "화재", "부상", "해킹", "도난", "안전"] },
  sub: { BILLING_DUP: ["두 번", "중복", "이중"], BILLING_REFUND: ["환불"], BILLING_WRONG: ["잘못", "오류"], OUTAGE_LONG: ["며칠", "시간째"], QUALITY_SLOW: ["느리", "속도"], QUALITY_COVERAGE: ["신호", "통화권"], CONTRACT_CANCEL: ["해지"], CONTRACT_RENEW: ["갱신"], SUPPORT_NOREPLY: ["응답", "무응답"], DELAY_ORDER: ["배송", "주문", "택배"] },
  date: /\d+\s*월|\d+\s*일|어제|지난|오늘|며칠 전/, amount: /\d+([.,]\d+)?\s*(sar|sr|리얄|리알)/i, contacted: /전화|문의|신고|연락|접수/, impact: /피해|손해|못했|불편|영향/,
};
const zh: ForeignTerms = {
  sector: { TELECOM: ["网络", "宽带", "流量", "套餐", "手机", "信号", "通话", "话费", "电信"], ENERGY: ["电费", "停电", "电力", "燃气", "电表", "天然气"], WATER: ["自来水", "水费", "漏水", "水压", "停水", "污水"], TRANSPORT: ["航班", "机票", "行李", "火车", "公交", "出租车", "机场", "航空"], ECOMMERCE: ["订单", "快递", "配送", "商品", "退货", "网购", "店铺"], BANKING: ["银行", "账户", "银行卡", "转账", "贷款", "信用卡"] },
  category: { BILLING: ["账单", "收费", "收取", "扣款", "付款", "扣费", "退款", "费用", "金额", "重复", "多收", "发票"], OUTAGE: ["中断", "停电", "断网", "无法使用", "不能用", "停水", "故障"], QUALITY: ["卡顿", "不稳定", "信号差", "质量", "掉线", "很慢"], CONTRACT: ["合同", "订阅", "续订", "取消", "条款", "违约金"], SUPPORT: ["客服", "没人回复", "无人处理", "态度", "无回应"], DELAY: ["延迟", "迟迟", "未送达", "没收到", "延误"], SAFETY: ["危险", "诈骗", "火灾", "受伤", "被盗", "安全", "黑客"] },
  sub: { BILLING_DUP: ["两次", "重复"], BILLING_REFUND: ["退款"], BILLING_WRONG: ["错误", "有误"], OUTAGE_LONG: ["几天", "小时"], QUALITY_SLOW: ["很慢", "速度"], QUALITY_COVERAGE: ["信号", "覆盖"], CONTRACT_CANCEL: ["取消"], CONTRACT_RENEW: ["续订"], SUPPORT_NOREPLY: ["没人回复", "无回应"], DELAY_ORDER: ["订单", "快递", "配送"] },
  date: /\d+月|\d+日|\d+号|昨天|上周|上个月|今天|前天/, amount: /\d+([.,]\d+)?\s*(sar|sr|里亚尔|里亚)/i, contacted: /打电话|致电|联系|投诉|报修|反映/, impact: /损失|影响|无法|不能|耽误/,
};
const ja: ForeignTerms = {
  sector: { TELECOM: ["インターネット", "通信", "データ", "プラン", "携帯", "スマホ", "回線", "通話", "wi-fi"], ENERGY: ["電気", "停電", "ガス", "電力", "メーター"], WATER: ["水道", "漏水", "水圧", "断水", "下水"], TRANSPORT: ["フライト", "航空", "航空券", "荷物", "電車", "バス", "タクシー", "空港"], ECOMMERCE: ["注文", "配送", "配達", "商品", "返品", "通販"], BANKING: ["銀行", "口座", "カード", "送金", "ローン", "振込"] },
  category: { BILLING: ["請求", "料金", "返金", "引き落とし", "二重", "金額", "手数料"], OUTAGE: ["停止", "停電", "断水", "つながらない", "使えない", "障害"], QUALITY: ["遅い", "不安定", "品質", "切れる"], CONTRACT: ["契約", "加入", "更新", "解約", "規約", "違約金"], SUPPORT: ["カスタマーサービス", "返信がない", "無視", "不親切", "担当者", "コールセンター"], DELAY: ["遅れ", "遅延", "届かない", "未着"], SAFETY: ["危険", "詐欺", "火事", "けが", "ハッキング", "盗難", "安全"] },
  sub: { BILLING_DUP: ["二重", "2回", "二回"], BILLING_REFUND: ["返金"], BILLING_WRONG: ["誤り", "間違い"], OUTAGE_LONG: ["数日", "時間"], QUALITY_SLOW: ["遅い", "速度"], QUALITY_COVERAGE: ["電波", "圏外"], CONTRACT_CANCEL: ["解約"], CONTRACT_RENEW: ["更新"], SUPPORT_NOREPLY: ["返信がない", "無視"], DELAY_ORDER: ["注文", "配送", "配達"] },
  date: /\d+月|\d+日|昨日|先週|先月|今日|一昨日/, amount: /\d+([.,]\d+)?\s*(sar|sr|リヤル|リアル)/i, contacted: /電話|問い合わせ|連絡|届け出|報告/, impact: /被害|損害|できなかった|困っ|影響/,
};
const hi: ForeignTerms = {
  sector: { TELECOM: ["इंटरनेट", "नेटवर्क", "डेटा", "पैकेज", "मोबाइल", "सिम", "वाई-फाई", "रिचार्ज"], ENERGY: ["बिजली", "गैस", "मीटर", "ऊर्जा"], WATER: ["पानी", "जल आपूर्ति", "रिसाव", "सीवर"], TRANSPORT: ["उड़ान", "फ्लाइट", "विमान टिकट", "सामान", "ट्रेन", "बस", "टैक्सी", "हवाई अड्डा"], ECOMMERCE: ["ऑर्डर", "डिलीवरी", "पार्सल", "उत्पाद", "दुकान"], BANKING: ["बैंक", "खाता", "कार्ड", "ट्रांसफर", "ऋण", "लोन", "एटीएम"] },
  category: { BILLING: ["बिल", "शुल्क", "कटौती", "काट", "वापसी", "रिफंड", "राशि", "दो बार", "रियाल"], OUTAGE: ["बंद", "बिजली कटौती", "काम नहीं", "बाधित", "ठप"], QUALITY: ["धीमा", "धीमी", "कमज़ोर", "कमजोर", "गुणवत्ता", "अस्थिर"], CONTRACT: ["अनुबंध", "सदस्यता", "नवीनीकरण", "रद्द", "शर्तें", "जुर्माना"], SUPPORT: ["ग्राहक सेवा", "जवाब नहीं", "कर्मचारी", "अनदेखा", "बदसलूकी"], DELAY: ["देरी", "देर से", "नहीं पहुँचा", "नहीं पहुंचा", "इंतज़ार", "इंतजार"], SAFETY: ["खतरा", "धोखाधड़ी", "आग", "चोट", "हैक", "चोरी", "सुरक्षा"] },
  sub: { BILLING_DUP: ["दो बार", "दोहरा"], BILLING_REFUND: ["रिफंड", "वापसी"], BILLING_WRONG: ["गलत"], OUTAGE_LONG: ["दिन", "घंटे"], QUALITY_SLOW: ["धीमा", "धीमी"], QUALITY_COVERAGE: ["कवरेज", "सिग्नल"], CONTRACT_CANCEL: ["रद्द"], CONTRACT_RENEW: ["नवीनीकरण"], SUPPORT_NOREPLY: ["जवाब नहीं"], DELAY_ORDER: ["ऑर्डर", "डिलीवरी", "पार्सल"] },
  date: /जनवरी|फ़रवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर|कल|पिछले|तारीख|आज/, amount: /\d+([.,]\d+)?\s*(sar|sr|रियाल)/i, contacted: /फोन|संपर्क|शिकायत की|कॉल किया|ईमेल/, impact: /नुकसान|असर|प्रभाव|परेशानी/,
};
const ur: ForeignTerms = {
  sector: { TELECOM: ["انٹرنیٹ", "نیٹ ورک", "ڈیٹا", "پیکیج", "موبائل", "سم", "وائی فائی", "بیلنس"], ENERGY: ["بجلی", "لوڈشیڈنگ", "گیس", "میٹر", "توانائی"], WATER: ["پانی", "رساؤ", "سیوریج"], TRANSPORT: ["پرواز", "فلائٹ", "ہوائی ٹکٹ", "سامان", "ٹرین", "بس", "ٹیکسی", "ہوائی اڈہ"], ECOMMERCE: ["آرڈر", "ڈیلیوری", "پارسل", "پروڈکٹ", "دکان"], BANKING: ["بینک", "اکاؤنٹ", "کارڈ", "ٹرانسفر", "قرض", "لون"] },
  category: { BILLING: ["بل", "چارجز", "کٹوتی", "کاٹ", "واپسی", "ریفنڈ", "رقم", "دو بار", "ریال"], OUTAGE: ["بند", "تعطل", "کام نہیں", "منقطع", "لوڈشیڈنگ"], QUALITY: ["سست", "کمزور", "معیار", "غیر مستحکم"], CONTRACT: ["معاہدہ", "سبسکرپشن", "تجدید", "منسوخ", "شرائط", "جرمانہ"], SUPPORT: ["کسٹمر سروس", "جواب نہیں", "عملہ", "نظر انداز", "بدسلوکی"], DELAY: ["تاخیر", "دیر سے", "نہیں پہنچا", "انتظار"], SAFETY: ["خطرہ", "دھوکہ", "آگ", "زخمی", "ہیک", "چوری", "حفاظت"] },
  sub: { BILLING_DUP: ["دو بار", "دوہرا"], BILLING_REFUND: ["ریفنڈ", "واپسی"], BILLING_WRONG: ["غلط"], OUTAGE_LONG: ["دن", "گھنٹے"], QUALITY_SLOW: ["سست"], QUALITY_COVERAGE: ["کوریج", "سگنل"], CONTRACT_CANCEL: ["منسوخ"], CONTRACT_RENEW: ["تجدید"], SUPPORT_NOREPLY: ["جواب نہیں"], DELAY_ORDER: ["آرڈر", "ڈیلیوری", "پارسل"] },
  date: /جنوری|فروری|مارچ|اپریل|مئی|جون|جولائی|اگست|ستمبر|اکتوبر|نومبر|دسمبر|کل|پچھلے|تاریخ|آج/, amount: /\d+([.,]\d+)?\s*(sar|sr|ریال)/i, contacted: /فون|رابطہ|شکایت کی|کال کی/, impact: /نقصان|اثر|پریشانی/,
};
const fr: ForeignTerms = {
  sector: { TELECOM: ["internet", "réseau", "forfait", "mobile", "carte sim", "appels", "fibre", "routeur", "débit", "couverture", "wifi"], ENERGY: ["électricité", "coupure de courant", "compteur", "gaz", "panne de courant"], WATER: ["eau ", "fuite", "pression", "égout", "canalisation"], TRANSPORT: ["vol ", "billet d'avion", "bagage", "train", "bus ", "taxi", "aéroport"], ECOMMERCE: ["commande", "livraison", "colis", "produit", "boutique"], BANKING: ["banque", "compte", "carte bancaire", "virement", "prêt", "crédit", "distributeur"] },
  category: { BILLING: ["facture", "frais", "prélevé", "débité", "facturé", "remboursement", "montant", "deux fois", "en double"], OUTAGE: ["coupure", "panne", "interruption", "ne fonctionne pas", "coupé"], QUALITY: ["lent", "lente", "faible", "instable", "qualité"], CONTRACT: ["contrat", "abonnement", "renouvellement", "résiliation", "résilier", "conditions", "pénalité"], SUPPORT: ["service client", "aucune réponse", "pas de réponse", "employé", "ignoré", "impoli"], DELAY: ["retard", "en retard", "pas livré", "jamais arrivé", "toujours pas"], SAFETY: ["danger", "arnaque", "fraude", "incendie", "blessure", "piraté", "sécurité"] },
  sub: { BILLING_DUP: ["deux fois", "double", "en double"], BILLING_REFUND: ["remboursement", "rembours"], BILLING_WRONG: ["erreur", "incorrect"], OUTAGE_LONG: ["heures", "jours"], QUALITY_SLOW: ["lent", "lente", "débit"], QUALITY_COVERAGE: ["couverture", "signal"], CONTRACT_CANCEL: ["résili", "annul"], CONTRACT_RENEW: ["renouvel"], SUPPORT_NOREPLY: ["aucune réponse", "pas de réponse"], DELAY_ORDER: ["commande", "livraison", "colis"] },
  date: /janvier|février|mars|avril|mai\b|juin|juillet|août|septembre|octobre|novembre|décembre|hier|depuis|dernier|dernière|aujourd'hui/, amount: /\d+([.,]\d+)?\s*(sar|sr|riyals?|rial)/i, contacted: /appelé|contacté|signalé|écrit|réclamation|mail/, impact: /perdu|impossible|préjudice|impact|affecté|pas pu/,
};

import { EXTENDED } from "./terms-extended";
export const FOREIGN_TERMS: Record<string, ForeignTerms | undefined> = { ko, zh, ja, hi, ur, fr, ...EXTENDED };
/** CJK and Hangul text carries about two and a half times as much meaning per character as Arabic or English. */
export const denseUnits = (s: string) => s.length + 1.5 * (s.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu)?.length ?? 0);
