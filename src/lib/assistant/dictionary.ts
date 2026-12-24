// Static text for the complaint-analysis panel in eight languages. Nothing here calls a service: switching the
// analysis language only picks another entry from this table, so it costs no translation quota. Internal codes
// (sector, category, subcategory, missing-item keys) never change; only the label shown for them does.
// Translations were written by the project team and need review by native speakers before production use.
import type { AnalysisLang } from "@/lib/translate/languages";
import { PANEL, type PanelStrings } from "./panel-strings"
import { JOURNEY, type JourneyStrings } from "./journey-strings";

export type SectorCode = "TELECOM" | "ENERGY" | "WATER" | "TRANSPORT" | "ECOMMERCE" | "BANKING";
export type CategoryCode = "BILLING" | "OUTAGE" | "QUALITY" | "CONTRACT" | "SUPPORT" | "DELAY" | "SAFETY";
export type SubCode = "BILLING_DUP" | "BILLING_REFUND" | "BILLING_WRONG" | "OUTAGE_LONG" | "QUALITY_SLOW" | "QUALITY_COVERAGE" | "CONTRACT_CANCEL" | "CONTRACT_RENEW" | "SUPPORT_NOREPLY" | "DELAY_ORDER";
export type MissingCode = "date" | "contacted" | "reference" | "amount" | "impact" | "detail";
export type DocCode = "BILLING" | "OUTAGE" | "DELAY" | "CONTRACT" | "SUPPORT";
export type SensitiveCode = "national-id" | "card" | "iban" | "password" | "email" | "phone";

export type Dict = Base & { panel: PanelStrings; journey: JourneyStrings };
type Base = {
  sector: Record<SectorCode, string>;
  category: Record<CategoryCode, string>;
  sub: Record<SubCode, string>;
  missing: Record<MissingCode, { label: string; why: string }>;
  doc: Record<DocCode, string>;
  sensitive: Record<SensitiveCode, string>;
  ui: {
    empty: string; sector: string; category: string; subcategory: string; notClear: string; notClearChoose: string; summary: string;
    completeness: string; bandHigh: string; bandMid: string; bandLow: string; missingTitle: string; docPrefix: string; noGaps: string; whyTitle: string;
    sensitiveTitle: string; nextTitle: string; nextAdd: string; nextDocs: string; nextRemove: string; nextReview: string; disclosure: string;
    langLabel: string; original: string; interface: string;
    reasonSector: string; reasonCategory: string; reasonSub: string; tie: string; reasonScore: string;
  };
};

const en: Base = {
  sector: { TELECOM: "Telecommunications", ENERGY: "Energy", WATER: "Water", TRANSPORT: "Transport", ECOMMERCE: "E-commerce", BANKING: "Banking" },
  category: { BILLING: "Billing and charges", OUTAGE: "Service outage", QUALITY: "Service quality", CONTRACT: "Contract and subscription terms", SUPPORT: "Customer service handling", DELAY: "Delay in delivery or fulfilment", SAFETY: "Safety and security" },
  sub: { BILLING_DUP: "Duplicate charge", BILLING_REFUND: "Refund of an amount", BILLING_WRONG: "Incorrect invoice amount", OUTAGE_LONG: "Extended outage", QUALITY_SLOW: "Slow service", QUALITY_COVERAGE: "Weak coverage", CONTRACT_CANCEL: "Subscription cancellation", CONTRACT_RENEW: "Automatic renewal", SUPPORT_NOREPLY: "No reply to a request", DELAY_ORDER: "Late delivery of an order" },
  missing: {
    date: { label: "When it happened or started", why: "It sets the timeline and lets the researcher match records." },
    contacted: { label: "What you already did with the provider (call, report, reply)", why: "The platform expects you to try to resolve it with the provider first." },
    reference: { label: "Your provider ticket or order number", why: "It speeds up tracing the case at the provider." },
    amount: { label: "The disputed amount in riyals", why: "Needed to size the claim and check the invoice." },
    impact: { label: "How the problem affected you", why: "It helps set the priority." },
    detail: { label: "More detail (ideally three sentences)", why: "Very short complaints usually need a follow-up request." },
  },
  doc: { BILLING: "A copy of the invoice or statement", OUTAGE: "A screenshot or a message from the provider", DELAY: "The order or booking confirmation", CONTRACT: "The contract or subscription terms", SUPPORT: "Messages or the chat number with customer service" },
  sensitive: {
    "national-id": "This looks like a national ID or residency number. You do not need to write it here.",
    card: "This looks like a card number. Remove it and keep only the last four digits.",
    iban: "This looks like an IBAN. Do not write it in full.",
    password: "Never write passwords or verification codes in a complaint.",
    email: "The text contains an email address. Your contact details are already on your account.",
    phone: "The text contains a mobile number. Your contact details are already on your account.",
  },
  ui: {
    empty: "Describe the problem (at least 12 characters) and the assistant will analyse it.", sector: "Suggested sector", category: "Suggested category", subcategory: "Subcategory",
    notClear: "Not clear", notClearChoose: "Not clear, choose it yourself", summary: "Suggested summary (an extract of your text)", completeness: "Completeness",
    bandHigh: "Well documented", bandMid: "Needs a few details", bandLow: "Needs more information", missingTitle: "Missing information and documents", docPrefix: "Suggested document", noGaps: "No obvious gaps.",
    whyTitle: "Why these suggestions?", sensitiveTitle: "Sensitive data you do not need to write", nextTitle: "Suggested next steps",
    nextAdd: "Add the missing details above to your description.", nextDocs: "Prepare the suggested documents. They are optional but shorten the review.",
    nextRemove: "Remove the sensitive data before submitting.", nextReview: "Check the suggested category yourself and choose the provider.",
    disclosure: "The assistant analyses your text in your browser with fixed rules and keyword matching. It is not a language model and does not send your text anywhere. Text is sent to an external translation service only if you press Translate. Every suggestion is editable and needs your review.",
    langLabel: "Analysis language", original: "Original", interface: "Interface",
    reasonSector: "Sector: matched “{w}” → {x}", reasonCategory: "Category: matched “{w}” → {x}", reasonSub: "Subcategory: {x}", tie: "(tie: the earliest mention was chosen, please check)",
    reasonScore: "Completeness {n}% = elements present out of 7 (date, prior action, reference, impact, enough detail, clear category, clear sector).",
  },
};

const ar: Base = {
  sector: { TELECOM: "الاتصالات", ENERGY: "الطاقة", WATER: "المياه", TRANSPORT: "النقل", ECOMMERCE: "التجارة الإلكترونية", BANKING: "الخدمات المصرفية" },
  category: { BILLING: "الفوترة والرسوم", OUTAGE: "انقطاع الخدمة", QUALITY: "جودة الخدمة", CONTRACT: "شروط العقد والاشتراك", SUPPORT: "تعامل خدمة العملاء", DELAY: "التأخر في التسليم أو التنفيذ", SAFETY: "السلامة والأمان" },
  sub: { BILLING_DUP: "خصم أو فوترة مكررة", BILLING_REFUND: "استرداد مبلغ", BILLING_WRONG: "مبلغ غير صحيح في الفاتورة", OUTAGE_LONG: "انقطاع ممتد", QUALITY_SLOW: "بطء في الخدمة", QUALITY_COVERAGE: "ضعف التغطية", CONTRACT_CANCEL: "إلغاء الاشتراك", CONTRACT_RENEW: "تجديد تلقائي", SUPPORT_NOREPLY: "عدم الرد على الطلب", DELAY_ORDER: "تأخر توصيل طلب" },
  missing: {
    date: { label: "تاريخ الحادثة أو متى بدأت المشكلة", why: "يحدد المهلة ويساعد الباحث على مطابقة السجلات." },
    contacted: { label: "ما فعلتَه مع مقدم الخدمة (اتصال، بلاغ، رد)", why: "تشترط المنصة محاولة الحل مع مقدم الخدمة أولاً." },
    reference: { label: "رقم بلاغك لدى مقدم الخدمة أو رقم الطلب", why: "يسرّع تتبع الحالة لدى مقدم الخدمة." },
    amount: { label: "المبلغ المتنازع عليه بالريال", why: "مطلوب لتقدير المطالبة والتحقق من الفاتورة." },
    impact: { label: "أثر المشكلة عليك", why: "يساعد على تقدير الأولوية." },
    detail: { label: "مزيد من التفاصيل (يفضل 3 جمل على الأقل)", why: "الشكاوى القصيرة جداً تتطلب غالباً طلب معلومات إضافية." },
  },
  doc: { BILLING: "صورة الفاتورة أو كشف الحساب", OUTAGE: "لقطة شاشة أو رسالة من مقدم الخدمة", DELAY: "تأكيد الطلب أو الحجز", CONTRACT: "نسخة العقد أو شروط الاشتراك", SUPPORT: "مراسلات أو رقم المحادثة مع خدمة العملاء" },
  sensitive: {
    "national-id": "يبدو أن النص يحتوي رقم هوية أو إقامة. لا حاجة لكتابته هنا.",
    card: "يبدو أن النص يحتوي رقم بطاقة. احذفه واكتفِ بآخر أربعة أرقام.",
    iban: "يبدو أن النص يحتوي رقم آيبان. لا تكتبه كاملاً.",
    password: "لا تكتب كلمات مرور أو رموز تحقق في الشكوى.",
    email: "يحتوي النص بريداً إلكترونياً. بياناتك محفوظة في حسابك، فلا حاجة لكتابتها.",
    phone: "يحتوي النص رقم جوال. بياناتك محفوظة في حسابك.",
  },
  ui: {
    empty: "اكتب وصف المشكلة (12 حرفاً على الأقل) ليحلله المساعد.", sector: "القطاع المقترح", category: "التصنيف المقترح", subcategory: "التصنيف الفرعي",
    notClear: "غير واضح", notClearChoose: "غير واضح، اختره بنفسك", summary: "ملخص مقترح (مقتطف من نصك)", completeness: "اكتمال الشكوى",
    bandHigh: "موثّقة جيداً", bandMid: "تحتاج بعض التفاصيل", bandLow: "تحتاج مزيداً من المعلومات", missingTitle: "معلومات ومستندات ناقصة", docPrefix: "مستند مقترح", noGaps: "لا توجد عناصر ناقصة ظاهرة.",
    whyTitle: "لماذا هذه الاقتراحات؟", sensitiveTitle: "بيانات حساسة غير لازمة", nextTitle: "الخطوات المقترحة",
    nextAdd: "أضف التفاصيل الناقصة أعلاه إلى وصفك.", nextDocs: "جهّز المستندات المقترحة. هي اختيارية لكنها تقصّر وقت الدراسة.",
    nextRemove: "احذف البيانات الحساسة قبل الإرسال.", nextReview: "راجع التصنيف المقترح بنفسك واختر مقدم الخدمة.",
    disclosure: "يحلل المساعد نصك داخل متصفحك بقواعد ثابتة ومطابقة كلمات، وهو ليس نموذجاً لغوياً ولا يرسل نصك إلى أي جهة. لا يُرسل النص إلى خدمة ترجمة خارجية إلا إذا ضغطت «ترجمة». كل اقتراح قابل للتعديل ويحتاج إلى مراجعتك.",
    langLabel: "لغة التحليل", original: "الأصلية", interface: "الواجهة",
    reasonSector: "القطاع «{w}» ← {x}", reasonCategory: "التصنيف «{w}» ← {x}", reasonSub: "التصنيف الفرعي: {x}", tie: "(تعادل: اخترنا الأسبق ذكراً، راجع اختيارك)",
    reasonScore: "الاكتمال {n}% = عدد العناصر الموجودة من 7 (تاريخ، إجراء سابق، رقم مرجعي، أثر، تفصيل كافٍ، تصنيف واضح، قطاع واضح).",
  },
};

const ko: Base = {
  sector: { TELECOM: "통신", ENERGY: "에너지", WATER: "수도", TRANSPORT: "교통", ECOMMERCE: "전자상거래", BANKING: "금융" },
  category: { BILLING: "요금 및 청구", OUTAGE: "서비스 중단", QUALITY: "서비스 품질", CONTRACT: "계약 및 가입 조건", SUPPORT: "고객 응대", DELAY: "배송 또는 처리 지연", SAFETY: "안전 및 보안" },
  sub: { BILLING_DUP: "중복 청구", BILLING_REFUND: "금액 환불", BILLING_WRONG: "청구서 금액 오류", OUTAGE_LONG: "장기간 중단", QUALITY_SLOW: "느린 서비스", QUALITY_COVERAGE: "약한 통화권역", CONTRACT_CANCEL: "가입 해지", CONTRACT_RENEW: "자동 갱신", SUPPORT_NOREPLY: "요청에 대한 무응답", DELAY_ORDER: "주문 배송 지연" },
  missing: {
    date: { label: "발생 시점 또는 시작 시점", why: "일정을 정하고 연구원이 기록을 대조하는 데 도움이 됩니다." },
    contacted: { label: "서비스 제공자에게 이미 한 조치(전화, 신고, 답변)", why: "플랫폼은 먼저 서비스 제공자와 해결을 시도하도록 요구합니다." },
    reference: { label: "서비스 제공자의 접수 번호 또는 주문 번호", why: "서비스 제공자에서 사건을 더 빨리 추적할 수 있습니다." },
    amount: { label: "분쟁 금액(리얄)", why: "청구 규모를 가늠하고 청구서를 확인하는 데 필요합니다." },
    impact: { label: "문제가 본인에게 준 영향", why: "우선순위를 정하는 데 도움이 됩니다." },
    detail: { label: "더 자세한 설명(가능하면 세 문장 이상)", why: "너무 짧은 민원은 보통 추가 요청이 필요합니다." },
  },
  doc: { BILLING: "청구서 또는 명세서 사본", OUTAGE: "화면 캡처 또는 서비스 제공자의 메시지", DELAY: "주문 또는 예약 확인서", CONTRACT: "계약서 또는 가입 조건", SUPPORT: "고객센터와 주고받은 메시지 또는 상담 번호" },
  sensitive: {
    "national-id": "신분증 또는 거주 번호로 보입니다. 여기에 적을 필요가 없습니다.",
    card: "카드 번호로 보입니다. 삭제하고 마지막 4자리만 남기세요.",
    iban: "IBAN으로 보입니다. 전체를 적지 마세요.",
    password: "민원에 비밀번호나 인증 코드를 적지 마세요.",
    email: "이메일 주소가 포함되어 있습니다. 연락처는 이미 계정에 저장되어 있습니다.",
    phone: "휴대전화 번호가 포함되어 있습니다. 연락처는 이미 계정에 저장되어 있습니다.",
  },
  ui: {
    empty: "문제를 설명해 주세요(12자 이상). 도우미가 분석합니다.", sector: "추천 분야", category: "추천 분류", subcategory: "세부 분류",
    notClear: "불분명", notClearChoose: "불분명합니다. 직접 선택하세요", summary: "추천 요약(작성하신 글에서 발췌)", completeness: "민원 완성도",
    bandHigh: "충분히 작성됨", bandMid: "몇 가지 보완 필요", bandLow: "더 많은 정보 필요", missingTitle: "부족한 정보와 서류", docPrefix: "추천 서류", noGaps: "눈에 띄는 누락이 없습니다.",
    whyTitle: "이 추천의 이유", sensitiveTitle: "적지 않아도 되는 민감 정보", nextTitle: "다음 단계 제안",
    nextAdd: "위의 부족한 내용을 설명에 추가하세요.", nextDocs: "추천 서류를 준비하세요. 선택 사항이지만 검토 시간이 단축됩니다.",
    nextRemove: "제출하기 전에 민감 정보를 삭제하세요.", nextReview: "추천 분류를 직접 확인하고 서비스 제공자를 선택하세요.",
    disclosure: "도우미는 고정된 규칙과 키워드 일치로 브라우저 안에서 글을 분석합니다. 언어 모델이 아니며 글을 어디에도 보내지 않습니다. 번역 버튼을 누를 때만 글이 외부 번역 서비스로 전송됩니다. 모든 제안은 수정할 수 있으며 본인의 확인이 필요합니다.",
    langLabel: "분석 언어", original: "원문 언어", interface: "화면 언어",
    reasonSector: "분야: “{w}” 일치 → {x}", reasonCategory: "분류: “{w}” 일치 → {x}", reasonSub: "세부 분류: {x}", tie: "(동점: 가장 먼저 언급된 것을 선택했으니 확인해 주세요)",
    reasonScore: "완성도 {n}% = 7개 항목 중 있는 항목 수(날짜, 이전 조치, 번호, 영향, 충분한 설명, 분류, 분야).",
  },
};

const zh: Base = {
  sector: { TELECOM: "电信", ENERGY: "能源", WATER: "供水", TRANSPORT: "交通", ECOMMERCE: "电子商务", BANKING: "银行" },
  category: { BILLING: "账单与收费", OUTAGE: "服务中断", QUALITY: "服务质量", CONTRACT: "合同与订阅条款", SUPPORT: "客户服务处理", DELAY: "交付或履行延迟", SAFETY: "安全与保障" },
  sub: { BILLING_DUP: "重复扣费", BILLING_REFUND: "退还款项", BILLING_WRONG: "账单金额有误", OUTAGE_LONG: "长时间中断", QUALITY_SLOW: "服务缓慢", QUALITY_COVERAGE: "覆盖较弱", CONTRACT_CANCEL: "取消订阅", CONTRACT_RENEW: "自动续订", SUPPORT_NOREPLY: "请求无人回复", DELAY_ORDER: "订单延迟送达" },
  missing: {
    date: { label: "事情发生或开始的时间", why: "用于确定时间线，并帮助研究人员核对记录。" },
    contacted: { label: "您已向服务提供方采取的行动（电话、投诉、回复）", why: "平台要求您先尝试与服务提供方解决。" },
    reference: { label: "服务提供方的工单号或订单号", why: "可加快服务提供方追查此案。" },
    amount: { label: "争议金额（里亚尔）", why: "用于估算索赔规模并核对账单。" },
    impact: { label: "问题对您造成的影响", why: "有助于确定优先级。" },
    detail: { label: "更多细节（最好至少三句话）", why: "过短的投诉通常需要再次补充信息。" },
  },
  doc: { BILLING: "账单或对账单副本", OUTAGE: "截图或服务提供方的消息", DELAY: "订单或预订确认", CONTRACT: "合同或订阅条款", SUPPORT: "与客服的往来消息或会话编号" },
  sensitive: {
    "national-id": "这看起来像身份证或居留号码，无需在此填写。",
    card: "这看起来像银行卡号。请删除，只保留后四位。",
    iban: "这看起来像 IBAN。请勿完整填写。",
    password: "请勿在投诉中填写密码或验证码。",
    email: "文本中包含电子邮箱。您的联系方式已保存在账户中。",
    phone: "文本中包含手机号码。您的联系方式已保存在账户中。",
  },
  ui: {
    empty: "请描述问题（至少 12 个字符），助手将进行分析。", sector: "建议行业", category: "建议类别", subcategory: "子类别",
    notClear: "不明确", notClearChoose: "不明确，请自行选择", summary: "建议摘要（摘自您的文字）", completeness: "投诉完整度",
    bandHigh: "资料充分", bandMid: "需补充少量细节", bandLow: "需要更多信息", missingTitle: "缺少的信息和材料", docPrefix: "建议材料", noGaps: "没有明显缺失。",
    whyTitle: "为什么给出这些建议？", sensitiveTitle: "无需填写的敏感信息", nextTitle: "建议的下一步",
    nextAdd: "请把上面缺少的细节补充到描述中。", nextDocs: "请准备建议的材料。它们是可选的，但能缩短审核时间。",
    nextRemove: "提交前请删除敏感信息。", nextReview: "请自行核对建议的类别，并选择服务提供方。",
    disclosure: "助手在您的浏览器中用固定规则和关键词匹配分析文字。它不是语言模型，也不会把文字发送到任何地方。只有当您点击“翻译”时，文字才会发送到外部翻译服务。所有建议都可修改，并需要您自行确认。",
    langLabel: "分析语言", original: "原文语言", interface: "界面语言",
    reasonSector: "行业：匹配“{w}”→ {x}", reasonCategory: "类别：匹配“{w}”→ {x}", reasonSub: "子类别：{x}", tie: "（并列：选择了最先提到的，请核对）",
    reasonScore: "完整度 {n}% = 7 项中已具备的项数（日期、已采取的行动、编号、影响、足够细节、明确类别、明确行业）。",
  },
};

const ja: Base = {
  sector: { TELECOM: "通信", ENERGY: "エネルギー", WATER: "水道", TRANSPORT: "交通", ECOMMERCE: "電子商取引", BANKING: "銀行" },
  category: { BILLING: "請求・料金", OUTAGE: "サービス停止", QUALITY: "サービス品質", CONTRACT: "契約・加入条件", SUPPORT: "カスタマーサービスの対応", DELAY: "配送・対応の遅れ", SAFETY: "安全・セキュリティ" },
  sub: { BILLING_DUP: "二重請求", BILLING_REFUND: "金額の返金", BILLING_WRONG: "請求書の金額の誤り", OUTAGE_LONG: "長時間の停止", QUALITY_SLOW: "サービスの遅さ", QUALITY_COVERAGE: "電波の弱さ", CONTRACT_CANCEL: "契約の解約", CONTRACT_RENEW: "自動更新", SUPPORT_NOREPLY: "依頼への返信なし", DELAY_ORDER: "注文の配送遅延" },
  missing: {
    date: { label: "いつ起きたか、いつ始まったか", why: "時系列を確定し、調査担当者が記録を照合するのに役立ちます。" },
    contacted: { label: "事業者にすでに行ったこと（電話、届出、返信）", why: "まず事業者と解決を試みることがプラットフォームの前提です。" },
    reference: { label: "事業者の受付番号または注文番号", why: "事業者での案件の追跡が早くなります。" },
    amount: { label: "争いのある金額（リヤル）", why: "請求の規模を見積もり、請求書を確認するために必要です。" },
    impact: { label: "問題があなたに与えた影響", why: "優先度の判断に役立ちます。" },
    detail: { label: "さらに詳しい説明（できれば3文以上）", why: "短すぎる苦情は、通常追加の確認が必要になります。" },
  },
  doc: { BILLING: "請求書または明細書の写し", OUTAGE: "スクリーンショットまたは事業者からのメッセージ", DELAY: "注文または予約の確認書", CONTRACT: "契約書または加入条件", SUPPORT: "カスタマーサービスとのやり取りまたはチャット番号" },
  sensitive: {
    "national-id": "身分証または居住者番号のようです。ここに書く必要はありません。",
    card: "カード番号のようです。削除し、下4桁のみにしてください。",
    iban: "IBAN のようです。全体は書かないでください。",
    password: "苦情にパスワードや確認コードを書かないでください。",
    email: "メールアドレスが含まれています。連絡先はすでにアカウントにあります。",
    phone: "携帯電話番号が含まれています。連絡先はすでにアカウントにあります。",
  },
  ui: {
    empty: "問題の内容を入力してください（12文字以上）。アシスタントが分析します。", sector: "推奨される分野", category: "推奨される分類", subcategory: "小分類",
    notClear: "不明", notClearChoose: "不明です。ご自身で選んでください", summary: "要約の提案（本文からの抜粋）", completeness: "苦情の充足度",
    bandHigh: "十分に記載されています", bandMid: "いくつか補足が必要です", bandLow: "さらに情報が必要です", missingTitle: "不足している情報と書類", docPrefix: "推奨書類", noGaps: "目立った不足はありません。",
    whyTitle: "この提案の理由", sensitiveTitle: "書く必要のない機微な情報", nextTitle: "次のステップの提案",
    nextAdd: "上記の不足している内容を説明に追加してください。", nextDocs: "推奨書類を準備してください。任意ですが、審査が早くなります。",
    nextRemove: "提出前に機微な情報を削除してください。", nextReview: "推奨された分類をご自身で確認し、事業者を選んでください。",
    disclosure: "アシスタントは固定ルールとキーワード照合で、ブラウザ内で文章を分析します。言語モデルではなく、文章をどこにも送信しません。「翻訳」を押したときだけ、文章が外部の翻訳サービスに送信されます。すべての提案は編集でき、ご自身の確認が必要です。",
    langLabel: "分析の言語", original: "原文の言語", interface: "画面の言語",
    reasonSector: "分野：「{w}」に一致 → {x}", reasonCategory: "分類：「{w}」に一致 → {x}", reasonSub: "小分類：{x}", tie: "（同点：最初に出てきたものを選びました。ご確認ください）",
    reasonScore: "充足度 {n}% = 7項目のうち揃っている数（日付、事前の対応、番号、影響、十分な説明、明確な分類、明確な分野）。",
  },
};

const hi: Base = {
  sector: { TELECOM: "दूरसंचार", ENERGY: "ऊर्जा", WATER: "जल", TRANSPORT: "परिवहन", ECOMMERCE: "ई-कॉमर्स", BANKING: "बैंकिंग" },
  category: { BILLING: "बिलिंग और शुल्क", OUTAGE: "सेवा बाधित", QUALITY: "सेवा की गुणवत्ता", CONTRACT: "अनुबंध और सदस्यता की शर्तें", SUPPORT: "ग्राहक सेवा का व्यवहार", DELAY: "डिलीवरी या कार्यान्वयन में देरी", SAFETY: "सुरक्षा" },
  sub: { BILLING_DUP: "दोहरा शुल्क", BILLING_REFUND: "राशि की वापसी", BILLING_WRONG: "बिल में गलत राशि", OUTAGE_LONG: "लंबे समय तक बाधा", QUALITY_SLOW: "धीमी सेवा", QUALITY_COVERAGE: "कमज़ोर नेटवर्क कवरेज", CONTRACT_CANCEL: "सदस्यता रद्द करना", CONTRACT_RENEW: "स्वचालित नवीनीकरण", SUPPORT_NOREPLY: "अनुरोध का कोई जवाब नहीं", DELAY_ORDER: "ऑर्डर की देर से डिलीवरी" },
  missing: {
    date: { label: "घटना कब हुई या कब शुरू हुई", why: "इससे समय-सीमा तय होती है और शोधकर्ता रिकॉर्ड मिला पाता है।" },
    contacted: { label: "सेवा प्रदाता के साथ आप पहले क्या कर चुके हैं (कॉल, शिकायत, जवाब)", why: "प्लेटफ़ॉर्म चाहता है कि आप पहले सेवा प्रदाता से समाधान का प्रयास करें।" },
    reference: { label: "सेवा प्रदाता का टिकट नंबर या ऑर्डर नंबर", why: "इससे सेवा प्रदाता के यहाँ मामला जल्दी खोजा जा सकता है।" },
    amount: { label: "विवादित राशि (रियाल में)", why: "दावे का आकार आँकने और बिल जाँचने के लिए ज़रूरी है।" },
    impact: { label: "समस्या का आप पर क्या असर पड़ा", why: "इससे प्राथमिकता तय करने में मदद मिलती है।" },
    detail: { label: "और विवरण (बेहतर है कम से कम तीन वाक्य)", why: "बहुत छोटी शिकायतों में अक्सर अतिरिक्त जानकारी माँगनी पड़ती है।" },
  },
  doc: { BILLING: "बिल या स्टेटमेंट की प्रति", OUTAGE: "स्क्रीनशॉट या सेवा प्रदाता का संदेश", DELAY: "ऑर्डर या बुकिंग की पुष्टि", CONTRACT: "अनुबंध या सदस्यता की शर्तें", SUPPORT: "ग्राहक सेवा से संदेश या चैट नंबर" },
  sensitive: {
    "national-id": "यह पहचान पत्र या निवास संख्या जैसा लगता है। इसे यहाँ लिखने की ज़रूरत नहीं है।",
    card: "यह कार्ड नंबर जैसा लगता है। इसे हटाएँ और केवल अंतिम चार अंक रखें।",
    iban: "यह IBAN जैसा लगता है। इसे पूरा न लिखें।",
    password: "शिकायत में पासवर्ड या सत्यापन कोड कभी न लिखें।",
    email: "पाठ में ईमेल पता है। आपकी संपर्क जानकारी आपके खाते में पहले से है।",
    phone: "पाठ में मोबाइल नंबर है। आपकी संपर्क जानकारी आपके खाते में पहले से है।",
  },
  ui: {
    empty: "समस्या का वर्णन लिखें (कम से कम 12 अक्षर), सहायक उसका विश्लेषण करेगा।", sector: "सुझाया गया क्षेत्र", category: "सुझाई गई श्रेणी", subcategory: "उप-श्रेणी",
    notClear: "स्पष्ट नहीं", notClearChoose: "स्पष्ट नहीं है, स्वयं चुनें", summary: "सुझाया गया सार (आपके पाठ का अंश)", completeness: "शिकायत की पूर्णता",
    bandHigh: "अच्छी तरह दर्ज", bandMid: "कुछ विवरण चाहिए", bandLow: "और जानकारी चाहिए", missingTitle: "अधूरी जानकारी और दस्तावेज़", docPrefix: "सुझाया गया दस्तावेज़", noGaps: "कोई स्पष्ट कमी नहीं।",
    whyTitle: "ये सुझाव क्यों?", sensitiveTitle: "संवेदनशील जानकारी जो लिखना ज़रूरी नहीं", nextTitle: "सुझाए गए अगले कदम",
    nextAdd: "ऊपर बताए गए अधूरे विवरण अपने वर्णन में जोड़ें।", nextDocs: "सुझाए गए दस्तावेज़ तैयार रखें। ये वैकल्पिक हैं, पर समीक्षा जल्दी होती है।",
    nextRemove: "जमा करने से पहले संवेदनशील जानकारी हटाएँ।", nextReview: "सुझाई गई श्रेणी स्वयं जाँचें और सेवा प्रदाता चुनें।",
    disclosure: "सहायक निश्चित नियमों और शब्द-मिलान से आपके पाठ का विश्लेषण आपके ब्राउज़र में ही करता है। यह भाषा मॉडल नहीं है और आपका पाठ कहीं नहीं भेजता। पाठ केवल तब बाहरी अनुवाद सेवा को भेजा जाता है जब आप «अनुवाद» दबाते हैं। हर सुझाव बदला जा सकता है और आपकी समीक्षा ज़रूरी है।",
    langLabel: "विश्लेषण की भाषा", original: "मूल भाषा", interface: "इंटरफ़ेस",
    reasonSector: "क्षेत्र: “{w}” मिला → {x}", reasonCategory: "श्रेणी: “{w}” मिला → {x}", reasonSub: "उप-श्रेणी: {x}", tie: "(बराबरी: सबसे पहले आया शब्द चुना गया, कृपया जाँचें)",
    reasonScore: "पूर्णता {n}% = 7 में से मौजूद तत्व (तारीख, पहले की कार्रवाई, संदर्भ संख्या, असर, पर्याप्त विवरण, स्पष्ट श्रेणी, स्पष्ट क्षेत्र)।",
  },
};

const ur: Base = {
  sector: { TELECOM: "ٹیلی کمیونیکیشن", ENERGY: "توانائی", WATER: "پانی", TRANSPORT: "نقل و حمل", ECOMMERCE: "ای کامرس", BANKING: "بینکاری" },
  category: { BILLING: "بلنگ اور چارجز", OUTAGE: "سروس میں تعطل", QUALITY: "سروس کا معیار", CONTRACT: "معاہدے اور سبسکرپشن کی شرائط", SUPPORT: "کسٹمر سروس کا رویہ", DELAY: "ڈیلیوری یا عمل درآمد میں تاخیر", SAFETY: "حفاظت اور سکیورٹی" },
  sub: { BILLING_DUP: "دوہرا چارج", BILLING_REFUND: "رقم کی واپسی", BILLING_WRONG: "بل میں غلط رقم", OUTAGE_LONG: "طویل تعطل", QUALITY_SLOW: "سست سروس", QUALITY_COVERAGE: "کمزور کوریج", CONTRACT_CANCEL: "سبسکرپشن منسوخ کرنا", CONTRACT_RENEW: "خودکار تجدید", SUPPORT_NOREPLY: "درخواست کا کوئی جواب نہیں", DELAY_ORDER: "آرڈر کی دیر سے ڈیلیوری" },
  missing: {
    date: { label: "واقعہ کب ہوا یا کب شروع ہوا", why: "اس سے وقت کا تعین ہوتا ہے اور محقق ریکارڈ سے ملا سکتا ہے۔" },
    contacted: { label: "سروس فراہم کنندہ کے ساتھ آپ پہلے کیا کر چکے ہیں (کال، شکایت، جواب)", why: "پلیٹ فارم چاہتا ہے کہ آپ پہلے سروس فراہم کنندہ سے حل کی کوشش کریں۔" },
    reference: { label: "سروس فراہم کنندہ کا ٹکٹ نمبر یا آرڈر نمبر", why: "اس سے سروس فراہم کنندہ کے پاس کیس جلدی تلاش ہوتا ہے۔" },
    amount: { label: "متنازع رقم (ریال میں)", why: "دعوے کا حجم جانچنے اور بل کی تصدیق کے لیے ضروری ہے۔" },
    impact: { label: "مسئلے کا آپ پر کیا اثر پڑا", why: "اس سے ترجیح طے کرنے میں مدد ملتی ہے۔" },
    detail: { label: "مزید تفصیل (بہتر ہے کم از کم تین جملے)", why: "بہت مختصر شکایات میں عموماً اضافی معلومات مانگنی پڑتی ہیں۔" },
  },
  doc: { BILLING: "بل یا اسٹیٹمنٹ کی کاپی", OUTAGE: "اسکرین شاٹ یا سروس فراہم کنندہ کا پیغام", DELAY: "آرڈر یا بکنگ کی تصدیق", CONTRACT: "معاہدہ یا سبسکرپشن کی شرائط", SUPPORT: "کسٹمر سروس سے پیغامات یا چیٹ نمبر" },
  sensitive: {
    "national-id": "یہ شناختی کارڈ یا اقامہ نمبر لگتا ہے۔ اسے یہاں لکھنے کی ضرورت نہیں۔",
    card: "یہ کارڈ نمبر لگتا ہے۔ اسے ہٹا دیں اور صرف آخری چار ہندسے رکھیں۔",
    iban: "یہ آئی بین لگتا ہے۔ اسے مکمل نہ لکھیں۔",
    password: "شکایت میں پاس ورڈ یا تصدیقی کوڈ ہرگز نہ لکھیں۔",
    email: "متن میں ای میل پتہ ہے۔ آپ کی رابطے کی معلومات آپ کے اکاؤنٹ میں پہلے سے موجود ہیں۔",
    phone: "متن میں موبائل نمبر ہے۔ آپ کی رابطے کی معلومات آپ کے اکاؤنٹ میں پہلے سے موجود ہیں۔",
  },
  ui: {
    empty: "مسئلے کی تفصیل لکھیں (کم از کم 12 حروف)، معاون اس کا تجزیہ کرے گا۔", sector: "تجویز کردہ شعبہ", category: "تجویز کردہ زمرہ", subcategory: "ذیلی زمرہ",
    notClear: "واضح نہیں", notClearChoose: "واضح نہیں، خود منتخب کریں", summary: "تجویز کردہ خلاصہ (آپ کے متن کا اقتباس)", completeness: "شکایت کی تکمیل",
    bandHigh: "اچھی طرح درج", bandMid: "کچھ تفصیل درکار ہے", bandLow: "مزید معلومات درکار ہیں", missingTitle: "ناقص معلومات اور دستاویزات", docPrefix: "تجویز کردہ دستاویز", noGaps: "کوئی نمایاں کمی نہیں۔",
    whyTitle: "یہ تجاویز کیوں؟", sensitiveTitle: "حساس معلومات جو لکھنا ضروری نہیں", nextTitle: "تجویز کردہ اگلے اقدامات",
    nextAdd: "اوپر بتائی گئی ناقص تفصیلات اپنی تحریر میں شامل کریں۔", nextDocs: "تجویز کردہ دستاویزات تیار رکھیں۔ یہ اختیاری ہیں مگر جائزہ جلد ہوتا ہے۔",
    nextRemove: "جمع کرانے سے پہلے حساس معلومات ہٹا دیں۔", nextReview: "تجویز کردہ زمرہ خود جانچیں اور سروس فراہم کنندہ منتخب کریں۔",
    disclosure: "معاون مقررہ اصولوں اور الفاظ کے ملاپ سے آپ کے متن کا تجزیہ آپ کے براؤزر ہی میں کرتا ہے۔ یہ لسانی ماڈل نہیں ہے اور آپ کا متن کہیں نہیں بھیجتا۔ متن صرف تب بیرونی ترجمہ سروس کو بھیجا جاتا ہے جب آپ «ترجمہ» دبائیں۔ ہر تجویز قابلِ ترمیم ہے اور آپ کے جائزے کی محتاج ہے۔",
    langLabel: "تجزیے کی زبان", original: "اصل زبان", interface: "انٹرفیس",
    reasonSector: "شعبہ: “{w}” ملا ← {x}", reasonCategory: "زمرہ: “{w}” ملا ← {x}", reasonSub: "ذیلی زمرہ: {x}", tie: "(برابری: سب سے پہلے آنے والا چُنا گیا، براہِ کرم جانچیں)",
    reasonScore: "تکمیل {n}% = 7 میں سے موجود عناصر (تاریخ، پہلے کا اقدام، حوالہ نمبر، اثر، کافی تفصیل، واضح زمرہ، واضح شعبہ)۔",
  },
};

const fr: Base = {
  sector: { TELECOM: "Télécommunications", ENERGY: "Énergie", WATER: "Eau", TRANSPORT: "Transport", ECOMMERCE: "Commerce en ligne", BANKING: "Banque" },
  category: { BILLING: "Facturation et frais", OUTAGE: "Interruption de service", QUALITY: "Qualité du service", CONTRACT: "Conditions du contrat et de l'abonnement", SUPPORT: "Traitement par le service client", DELAY: "Retard de livraison ou d'exécution", SAFETY: "Sécurité" },
  sub: { BILLING_DUP: "Facturation en double", BILLING_REFUND: "Remboursement d'un montant", BILLING_WRONG: "Montant de facture incorrect", OUTAGE_LONG: "Interruption prolongée", QUALITY_SLOW: "Service lent", QUALITY_COVERAGE: "Couverture faible", CONTRACT_CANCEL: "Résiliation de l'abonnement", CONTRACT_RENEW: "Renouvellement automatique", SUPPORT_NOREPLY: "Aucune réponse à une demande", DELAY_ORDER: "Livraison tardive d'une commande" },
  missing: {
    date: { label: "Quand cela s'est produit ou a commencé", why: "Cela fixe la chronologie et aide le chercheur à rapprocher les dossiers." },
    contacted: { label: "Ce que vous avez déjà fait auprès du prestataire (appel, signalement, réponse)", why: "La plateforme attend que vous tentiez d'abord de résoudre le problème avec le prestataire." },
    reference: { label: "Votre numéro de ticket ou de commande chez le prestataire", why: "Cela accélère le suivi du dossier chez le prestataire." },
    amount: { label: "Le montant contesté en riyals", why: "Nécessaire pour évaluer la demande et vérifier la facture." },
    impact: { label: "L'impact du problème sur vous", why: "Cela aide à fixer la priorité." },
    detail: { label: "Plus de détails (idéalement trois phrases)", why: "Les plaintes très courtes exigent souvent une demande d'informations complémentaires." },
  },
  doc: { BILLING: "Une copie de la facture ou du relevé", OUTAGE: "Une capture d'écran ou un message du prestataire", DELAY: "La confirmation de la commande ou de la réservation", CONTRACT: "Le contrat ou les conditions de l'abonnement", SUPPORT: "Les messages ou le numéro de chat avec le service client" },
  sensitive: {
    "national-id": "Cela ressemble à un numéro d'identité ou de résidence. Inutile de l'écrire ici.",
    card: "Cela ressemble à un numéro de carte. Supprimez-le et gardez seulement les quatre derniers chiffres.",
    iban: "Cela ressemble à un IBAN. Ne l'écrivez pas en entier.",
    password: "N'écrivez jamais de mot de passe ni de code de vérification dans une plainte.",
    email: "Le texte contient une adresse e-mail. Vos coordonnées figurent déjà dans votre compte.",
    phone: "Le texte contient un numéro de mobile. Vos coordonnées figurent déjà dans votre compte.",
  },
  ui: {
    empty: "Décrivez le problème (12 caractères au moins) et l'assistant l'analysera.", sector: "Secteur suggéré", category: "Catégorie suggérée", subcategory: "Sous-catégorie",
    notClear: "Pas clair", notClearChoose: "Pas clair, choisissez vous-même", summary: "Résumé suggéré (extrait de votre texte)", completeness: "Complétude de la plainte",
    bandHigh: "Bien documentée", bandMid: "Quelques détails à ajouter", bandLow: "Plus d'informations nécessaires", missingTitle: "Informations et documents manquants", docPrefix: "Document suggéré", noGaps: "Aucune lacune évidente.",
    whyTitle: "Pourquoi ces suggestions ?", sensitiveTitle: "Données sensibles inutiles à écrire", nextTitle: "Prochaines étapes suggérées",
    nextAdd: "Ajoutez à votre description les détails manquants ci-dessus.", nextDocs: "Préparez les documents suggérés. Ils sont facultatifs mais accélèrent l'examen.",
    nextRemove: "Supprimez les données sensibles avant d'envoyer.", nextReview: "Vérifiez vous-même la catégorie suggérée et choisissez le prestataire.",
    disclosure: "L'assistant analyse votre texte dans votre navigateur avec des règles fixes et une recherche de mots-clés. Ce n'est pas un modèle de langage et il n'envoie votre texte nulle part. Le texte n'est envoyé à un service de traduction externe que si vous appuyez sur Traduire. Chaque suggestion est modifiable et doit être vérifiée par vous.",
    langLabel: "Langue de l'analyse", original: "Langue d'origine", interface: "Interface",
    reasonSector: "Secteur : « {w} » reconnu → {x}", reasonCategory: "Catégorie : « {w} » reconnu → {x}", reasonSub: "Sous-catégorie : {x}", tie: "(égalité : la première mention a été retenue, à vérifier)",
    reasonScore: "Complétude {n} % = éléments présents sur 7 (date, démarche préalable, référence, impact, détail suffisant, catégorie claire, secteur clair).",
  },
};

const withPanel = (l: AnalysisLang, b: Base): Dict => ({ ...b, panel: PANEL[l], journey: JOURNEY[l] });
export const DICTIONARY: Record<AnalysisLang, Dict> = { ar: withPanel("ar", ar), en: withPanel("en", en), ko: withPanel("ko", ko), zh: withPanel("zh", zh), ja: withPanel("ja", ja), hi: withPanel("hi", hi), ur: withPanel("ur", ur), fr: withPanel("fr", fr) };
