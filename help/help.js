"use strict";
const controls = document.getElementById("controls");
const input = controls.querySelector('input[type="search"]');
const statusLine = controls.querySelector('[role="status"]');
const filters = [...controls.querySelectorAll("nav button")];
const sections = [...document.querySelectorAll("section")];
const normalize = (text) =>
	text.normalize("NFKC").toLowerCase().replace(/\s+/gu, "");
const items = [...document.querySelectorAll("section details")].map(
	(element) => {
		element.open = false;
		const searchable = element.cloneNode(true);
		searchable.querySelector('a[href="#prepare"]')?.remove();
		return {
			element,
			id: element.id,
			question: element.querySelector("summary").textContent,
			keywords: element.dataset.words.split("|"),
			group: element.parentElement.dataset.group,
			words: normalize(searchable.textContent + element.dataset.words),
		};
	},
);
const fullQuestion = (query) => normalize(query).replace(/[?.!]+$/u, "");
const reservationQuestion =
	/^예약(?:은|이|을|도)?(?:방법|어떻게(?:하나요|해요)|할수있(?:나요|어요)|언제(?:부터)?|(?:언제(?:부터)?)?(?:돼요|되나요|가능(?:해요|한가요)|받아요|받나요))?$/u;
const feeQuestion =
	/^(?:수수료|요금|이용료|입점비)(?:은|는|이|가|을|를|도)?(?:있(?:나요|어요)|얼마(?:예요|인가요)|(?:좀)?알려주세요|무료(?:예요|인가요))?$/u;
const paymentQuestion = /^돈을?내야(?:하나요|해요)$/u;
function betaAnswer(query) {
	if (!document.querySelector("#ask[data-beta]")) return;
	const text = fullQuestion(query);
	if (reservationQuestion.test(text))
		return items.find((item) => item.id === "booking-readiness");
	if (feeQuestion.test(text) || paymentQuestion.test(text))
		return items.find((item) => item.id === "beta-free");
}
function update(active) {
	const query = normalize(input.value);
	const answer = betaAnswer(query);
	for (const button of filters)
		button.setAttribute("aria-pressed", String(button === active));
	let count = 0;
	for (const { element, group, words, keywords } of items) {
		const readiness = element.id === "booking-readiness" && group === "고객";
		const shared = readiness && query && active.dataset.group === "가맹점";
		element.hidden =
			(active !== filters[0] && group !== active.dataset.group && !shared) ||
			(answer?.element !== element && !words.includes(query));
		if (element.hidden) continue;
		count++;
		if (
			answer?.element === element ||
			(readiness && (query || active !== filters[0])) ||
			(query && keywords.some((word) => normalize(word) === query))
		)
			element.open = true;
	}
	for (const section of sections)
		section.hidden = !section.querySelector("details:not([hidden])");
	document.getElementById("empty").hidden = count !== 0;
	statusLine.textContent =
		count === 0
			? "검색 결과가 없어요. 다른 단어로 다시 찾을 수 있어요. 원하는 답이 없으면 메일로 문의할 수 있어요."
			: query
				? "질문 " + count + "개"
				: "";
}
input.addEventListener("input", () =>
	update(
		filters.find((button) => button.getAttribute("aria-pressed") === "true"),
	),
);
for (const button of filters)
	button.addEventListener("click", () => update(button));
function reveal() {
	const target = document.getElementById(location.hash.slice(1));
	if (!(target instanceof HTMLDetailsElement)) return;
	input.value = "";
	update(filters[0]);
	target.open = true;
	target.querySelector("summary").focus({ preventScroll: true });
	target.scrollIntoView({ block: "nearest" });
}
controls.hidden = false;
window.addEventListener("hashchange", reveal);
reveal();

const merchantMenu = document.querySelector(".merchant-head button");
if (merchantMenu) {
	merchantMenu.hidden = false;
	const closeMenu = () => merchantMenu.setAttribute("aria-expanded", "false");
	merchantMenu.addEventListener("click", () => {
		merchantMenu.setAttribute(
			"aria-expanded",
			String(merchantMenu.getAttribute("aria-expanded") !== "true"),
		);
	});
	document.addEventListener("click", (event) => {
		if (!merchantMenu.contains(event.target)) closeMenu();
	});
	document.addEventListener("focusin", (event) => {
		if (!merchantMenu.parentElement.contains(event.target)) closeMenu();
	});
	document.addEventListener("keydown", (event) => {
		if (
			event.key === "Escape" &&
			merchantMenu.getAttribute("aria-expanded") === "true"
		) {
			closeMenu();
			merchantMenu.focus();
		}
	});
}

const askForm = document.getElementById("ask");
const questionInput = document.getElementById("question");
const output = document.getElementById("response");
const title = document.querySelector("h1");
const endpoint = askForm.dataset.endpoint;
const calculator = document.getElementById("calculator").getAttribute("href");
const accident =
	/사고|충돌|추돌|박았|들이받|부상|다쳤|다친|다쳐|다치|파손|보험처리|접촉했|부딪|부딫|출혈|구급차|응급|에어백|화재|긁힘|긁었|긁혔|전복|펑크|통증|병원|119|112|(?<!환|지|선|후|할)불이?(?:나고|났|나요|납니다|붙|번지|타고)|연기(?:가?(?:나|납니다|발생|솟|피어|올라)|냄새)|(?:차량|차|엔진|보닛|타이어)(?:에서)?연기/u;
const roadsideDamage =
	/침수|(?:바퀴|타이어)(?:가|는|를)?터(?:짐|졌|져|지)|(?:범퍼|유리|차체|옆면|가드레일|차량|자동차|차문|사이드미러|앞차|뒷차|주차장|운전|주행|기둥|벽|차).{0,8}(?:쿵|쓸[림렸려]|깨[짐졌져지]|깼)|쿵.{0,12}(?:차|범퍼|운전|주행)|(?:목|허리|머리|어깨|팔|다리|무릎|손목|가슴|몸|사람|운전자|손님)(?:이|가|도|는|을)?(?:너무|많이|계속)?아[파프픔]/u;
function isEmergency(text) {
	return (
		accident.test(text) ||
		text === "연기" ||
		roadsideDamage.test(
			text.replace(
				/(?:화면|글자|글씨|계산기|앱|이미지|파일|버튼)(?:이|가|는|도)?(?:깨[짐졌져지]|터[짐졌져지])/gu,
				"",
			),
		)
	);
}
const sensitive =
	/분쟁|출금|돈빠|돌려줘|영수증|세금계산서|환불|환급|결제|청구|납품|보장|약속|유료|사고|충돌|파손|보험처리|개인정보|사생활|신분증|주소삭제|비밀번호|약관|유출|수수료|가격확정|돈내|비용|해지|과금|구독|탈퇴|아이디.*삭제|삭제.*계정|계정.*지우|회원탈퇴|계정.*삭제|탈퇴|위약|정산|카드번호|면허번호|주민번호|전화번호|@|\d{2,4}[-.]?\d{3,4}[-.]?\d{4}/u;
const compact = (text) =>
	normalize(
		text.replace(/(에서|으로|을|를|은|는|이|가|에|도)(?=\s|$)/gu, ""),
	).replace(/[?!.,‘’]/gu, "");

function ranked(text) {
	const query = compact(text);
	const pairs = new Set(
		Array.from(query, (_, i) => query.slice(i, i + 2)).filter(
			(s) =>
				s.length === 2 &&
				!/^(?:어요|아요|해요|네요|나요|까요|하나|세요|주세|합니|니다|습니|있어|없어|돼요|궁금|떻게|어떻|알려|싶어|할수|수있|려요|되나|인가)$/u.test(
					s,
				),
		),
	);
	return items
		.map((item) => {
			const terms = [item.question, ...item.keywords].map(compact);
			const score = Math.max(
				...terms.map((term) => {
					if (query === term) return 3;
					const remainder = query.replace(term, "");
					if (
						term.length >= 2 &&
						query.includes(term) &&
						/^(?:어떻게|하나요|해요|해|방법|신청|궁금해요?|궁금합니다|어디서|어디|보나요|알려주세요|주세요|자료|해줘|사용법|보기|사용|오류|등록하려면|할것|양식|써볼래요|만들죠|안보여요|무료인가요|뭘넣어|이?필요한정보|하고싶어요|포함인가요|할수없어요|하기|할까요|대행)+$/u.test(
							remainder,
						)
					)
						return 1 + Math.min(term.length, 12) / 12;
					const matches = [...pairs].filter((pair) =>
						term.includes(pair),
					).length;
					const score =
						(2 * matches) /
						(Math.max(1, query.length - 1) + Math.max(1, term.length - 1));
					if (matches < 2 && !query.includes(term)) return 0;
					return term.length >= 2 && query.includes(term)
						? Math.max(score, 0.3)
						: score;
				}),
			);
			return { item, score };
		})
		.filter((hit) => hit.score >= 0.25)
		.sort((a, b) => b.score - a.score);
}

function link(href, label) {
	const anchor = document.createElement("a");
	anchor.href = href;
	anchor.textContent = label;
	return anchor;
}
function show(text, refs, kind) {
	const ai = kind === "ai";
	title.textContent = ai
		? "고로 AI가 찾은 답이에요"
		: "궁금한 내용을 도움말에서 찾아요";
	output.replaceChildren();
	delete output.dataset.faq;
	const caption = document.createElement("strong");
	caption.textContent = ai
		? "고로 AI"
		: kind === "local"
			? "도움말에서 찾은 답"
			: "문의 안내";
	const answer = document.createElement("p");
	answer.textContent = text;
	output.append(caption, answer);
	if (ai) {
		for (const ref of refs) output.append(link(ref.href, ref.title));
		return;
	}

	if (kind === "handoff") {
		if (refs.length) {
			const heading = document.createElement("strong");
			heading.textContent = "비슷한 답을 모았어요";
			output.append(heading);
			for (const item of refs) {
				const button = document.createElement("button");
				button.type = "button";
				button.textContent = item.question;
				button.addEventListener("click", () => {
					current?.abort();
					questionInput.value = item.question;
					showLocal(item);
					questionInput.focus();
				});
				output.append(button);
			}
		}
		output.append(link("#contact", "문의 메일 작성하기"));
		return;
	}
	const id = refs[0].id;
	output.append(link("#" + id, refs[0].question));
	output.dataset.faq = id;
	for (const tool of refs[0].element.querySelectorAll("a[data-tool]"))
		output.append(tool.cloneNode(true));
	if (id === "vehicle-promotion") return;
	if (id.startsWith("calculator-"))
		output.append(link(calculator, "무료 매출 계산기 열기"));
	else if (refs[0].group === "가맹점")
		output.append(link("#loi", "상담 신청하기"));
	else output.append(link("#contact", "문의 메일 작성하기"));
}

function showLocal(item) {
	show(item.element.querySelector("p span").textContent, [item], "local");
}
let current;
async function ask(raw) {
	current?.abort();
	const controller = new AbortController();
	current = controller;
	const question = raw.trim();
	const exact = items.find(
		(item) => normalize(item.question) === normalize(question),
	);
	const signature = items.find((item) =>
		item.element.hasAttribute("data-signature"),
	);
	const booking = items.find((item) => item.id === "booking-readiness");
	if (
		signature &&
		(exact === signature ||
			signature.keywords.some(
				(term) => term.endsWith("?") && normalize(term) === normalize(question),
			))
	) {
		showLocal(signature);
		return;
	}
	const text = normalize(question).replace(/[^가-힣a-z0-9@]/gu, "");
	if (isEmergency(text)) {
		show(
			"먼저 안전을 확보하세요.\n1. 119나 112에 전화하세요.\n2. 가입한 보험사에도 연락하세요.",
			[],
			"handoff",
		);
		return;
	}
	const beta = betaAnswer(question);
	if (beta && Array.from(question).length <= 500) {
		showLocal(beta);
		return;
	}
	if (!question || Array.from(question).length > 500 || sensitive.test(text)) {
		show("이 내용은 아래에서 메일로 문의할 수 있어요.", [], "handoff");
		return;
	}
	if (
		askForm.hasAttribute("data-beta") &&
		/예약|요금(?!표)|이용료|입점비|돈을?내/u.test(text)
	) {
		const full = fullQuestion(question);
		const known = items.find((item) =>
			[item.question, ...item.keywords].some(
				(term) => fullQuestion(term) === full,
			),
		);
		if (known) {
			showLocal(known);
			return;
		}
		show("이 내용은 아래에서 메일로 문의할 수 있어요.", [], "handoff");
		return;
	}
	if (
		!signature &&
		booking &&
		text.startsWith("전자계약") &&
		booking.keywords.some(
			(term) =>
				(term.endsWith("?") || /^전자계약서?$/u.test(normalize(term))) &&
				compact(term) === compact(question),
		)
	) {
		showLocal(booking);
		return;
	}
	if (text.includes("계약")) {
		const guidance =
			/취소|철회|계약금|무효|파기|해제|손해|배상|소송|불이행|해약|소멸|종료|강제|거부|위조|무단/u.test(
				text,
			)
				? undefined
				: /전자계약/u.test(text) && /서명|사인|싸인/u.test(text)
					? (signature ?? booking)
					: /상담신청|도입상담|도입의향서|무료신청/u.test(text)
						? items.find((item) => item.id === "letter-of-intent")
						: undefined;
		if (guidance)
			show(
				"정확한 답을 찾지 못했어요. 원하는 답이 없으면 메일로 문의할 수 있어요.",
				[guidance],
				"handoff",
			);
		else show("이 내용은 아래에서 메일로 문의할 수 있어요.", [], "handoff");
		return;
	}
	const hits = ranked(question);
	const best = hits[0];
	if (best && best.score >= 0.8 && best.score - (hits[1]?.score ?? 0) > 0.04) {
		showLocal(best.item);
		return;
	}
	const fallback = () =>
		show(
			hits.length
				? "정확한 답을 찾지 못했어요. 원하는 답이 없으면 메일로 문의할 수 있어요."
				: "정확한 답을 찾지 못했어요. 메일로 문의할 수 있어요.",
			hits.slice(0, 3).map((hit) => hit.item),
			"handoff",
		);
	fallback();
	if (!endpoint) return;
	const timer = window.setTimeout(() => controller.abort(), 8000);
	try {
		const response = await fetch(
			(endpoint === "/" ? "" : endpoint) + "/api/v1/public/cargoro-help-ask",
			{
				method: "POST",
				credentials: "omit",
				referrerPolicy: "no-referrer",
				redirect: "error",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ question, locale: "ko" }),
				signal: controller.signal,
			},
		);
		if (response.status !== 200) return;
		const result = await response.json();
		if (controller.signal.aborted || current !== controller) return;
		if (
			result.grounded !== true ||
			result.fallback !== null ||
			typeof result.faq_version !== "string" ||
			typeof result.answer !== "string" ||
			!result.answer.trim() ||
			!Array.isArray(result.sources) ||
			!result.sources.length
		)
			return;
		const targets = new Map([
			["calculator", calculator],
			["loi", "#loi"],
			["help", "#top"],
		]);
		const refs = [];
		for (const source of result.sources) {
			const href = targets.get(source?.id);
			if (!href || typeof source.title !== "string" || !source.title.trim())
				return;
			refs.push({ href, title: source.title });
		}
		show(result.answer, refs, "ai");
	} catch (error) {
		if (!controller.signal.aborted && current === controller) fallback();
	} finally {
		clearTimeout(timer);
	}
}
askForm.addEventListener("submit", (event) => {
	event.preventDefault();
	ask(questionInput.value);
	questionInput.select();
});
for (const button of document.querySelectorAll("#popular button")) {
	button.addEventListener("click", () => {
		questionInput.value = button.textContent;
		askForm.requestSubmit();
	});
}

const email = "cargoro.bpo@gmail.com";
for (const anchor of document.querySelectorAll("#email, #consult-email")) {
	anchor.textContent = email;
	anchor.href = "mailto:" + email;
}
const category = document.querySelector("#contact select");
const bodyInput = document.querySelector("#contact textarea");
const related = document.getElementById("related");
function suggest() {
	const text = bodyInput.value.trim();
	related.replaceChildren();
	if (!text) return;
	const matches = ranked(text)
		.filter(
			(hit) =>
				hit.score >= 0.25 &&
				hit.item.element.dataset.category === category.value,
		)
		.slice(0, 3);
	related.append(
		matches.length
			? "비슷한 질문"
			: "비슷한 질문이 없어요. 메일로 문의할 수 있어요.",
	);
	for (const { item } of matches)
		related.append(link("#" + item.id, item.question));
}
bodyInput.addEventListener("input", suggest);
category.addEventListener("change", suggest);
for (const fields of document.querySelectorAll(".fields")) {
	const loi = fields.parentElement.id === "loi";
	const inputs = [...fields.querySelectorAll("input")];
	const feedback = document.createElement("p");
	feedback.setAttribute("aria-live", "polite");
	const clearFeedback = () => feedback.replaceChildren();
	fields.addEventListener("input", clearFeedback);
	fields.addEventListener("change", clearFeedback);
	const message = () => {
		clearFeedback();
		const body = loi
			? inputs
					.map(
						(input) =>
							input.parentElement.textContent + ": " + input.value.trim(),
					)
					.join("\n")
			: bodyInput.value.trim();
		if (!body || inputs.some((input) => !input.value.trim())) {
			feedback.textContent = loi
				? "상담 신청에는 업체명, 담당자 이름, 지역, 보유 차량 대수가 필요해요."
				: "문의 내용이 비어 있어요.";
			return;
		}
		const summary = loi
			? "상담 신청하기"
			: Array.from(body.replace(/\s+/gu, " "))
					.slice(0, 40)
					.join("")
					.replace(/[?？\s]+$/u, "") || "일반 문의";
		const topic =
			category.value === "billing_refund"
				? "요금"
				: category.selectedOptions[0].label;
		const subject =
			(loi ? "[카고로 문의] " : "[카고로 문의/" + topic + "] ") + summary;
		return { subject, body };
	};
	function action(label, run) {
		const button = document.createElement("button");
		button.type = "button";
		button.textContent = label;
		button.addEventListener("click", run);
		fields.append(button);
	}
	const openLabel = loi ? "상담 신청하기" : "메일로 문의하기";
	action(openLabel, () => {
		const data = message();
		if (data) {
			const anchor = link(
				"mailto:" +
					email +
					"?subject=" +
					encodeURIComponent(data.subject) +
					"&body=" +
					encodeURIComponent(data.body),
				openLabel,
			);
			anchor.click();
		}
	});
	async function copy(text) {
		try {
			await navigator.clipboard.writeText(text);
			feedback.textContent = "복사했어요.";
		} catch (error) {
			feedback.textContent =
				"자동으로 복사하지 못했어요. 아래 내용을 직접 선택해 복사할 수 있어요.";
			const area = document.createElement("textarea");
			area.readOnly = true;
			area.value = text;
			feedback.append(area);
			area.select();
		}
	}
	action("메일 주소 복사", () => copy(email));
	action("제목과 본문 복사", () => {
		const data = message();
		if (data) copy(data.subject + "\n" + data.body);
	});
	fields.append(feedback);
	fields.hidden = false;
}
