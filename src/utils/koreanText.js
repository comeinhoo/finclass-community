// 한글 인코딩이 깨진 값을 되돌리는 도우미.
//
// 예전에 저장된 문서 가운데 UTF-8 바이트를 EUC-KR(CP949)로 잘못 읽어
// '교사'가 '援먯궗'처럼 저장된 값이 있다. 화면에 그대로 나오면 읽을 수 없으므로,
// 표시 직전에 복원을 시도하고 그래도 읽을 수 없으면 안전한 기본값을 쓴다.

const BROKEN_KOREAN_PATTERN = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFFFD]/;

export const JOB_PLACEHOLDER_VALUES = ["없음", "무직", "직업 없음"];
export const TEACHER_JOB_LABEL = "교사";

// CP949 표를 일부만 지원하는 환경을 위한 최소 대응표.
// (가장 흔한 값인 '교사'가 깨진 형태)
const KNOWN_BROKEN_LABELS = new Map([["\u63F4\uBAEF\uAD97", "\uAD50\uC0AC"]]);

let cp949ReverseMap = null;

// CP949로 읽힌 글자를 다시 바이트로 돌리기 위한 역방향 표를 만든다.
// 브라우저에는 CP949 인코더가 없어서, 모든 2바이트 조합을 한 번 디코딩해 표를 만든다.
const buildCp949ReverseMap = () => {
  const map = new Map();
  let decoder = null;

  try {
    decoder = new TextDecoder("euc-kr");
  } catch (_error) {
    return map;
  }

  for (let lead = 0x81; lead <= 0xfe; lead += 1) {
    for (let trail = 0x41; trail <= 0xfe; trail += 1) {
      let text = "";
      try {
        text = decoder.decode(new Uint8Array([lead, trail]));
      } catch (_error) {
        continue;
      }
      if (text.length !== 1 || text === "\uFFFD") continue;
      if (!map.has(text)) map.set(text, [lead, trail]);
    }
  }

  return map;
};

const decodeUtf8FromCp949 = (text) => {
  if (!cp949ReverseMap) {
    cp949ReverseMap = buildCp949ReverseMap();
  }
  if (!cp949ReverseMap.size) return null;

  const bytes = new Uint8Array(text.length * 2);
  let offset = 0;

  for (const character of text) {
    const pair = cp949ReverseMap.get(character);
    if (!pair) return null;
    bytes[offset] = pair[0];
    bytes[offset + 1] = pair[1];
    offset += 2;
  }

  try {
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(
      bytes.subarray(0, offset),
    );
    if (!decoded || decoded.includes("\uFFFD")) return null;
    return decoded;
  } catch (_error) {
    return null;
  }
};

/**
 * 인코딩이 깨진 한글로 보이는지 확인한다.
 * (한글 라벨에 거의 쓰이지 않는 한자·대체 문자·깨짐 문자가 있으면 의심)
 */
export const looksLikeBrokenKorean = (value) => {
  const text = String(value ?? "");
  if (!text) return false;
  return BROKEN_KOREAN_PATTERN.test(text) || text.includes("\uFFFD");
};

/**
 * 깨진 한글을 복원한다. 복원할 수 없으면 원래 값을 그대로 돌려준다.
 */
export const repairBrokenKorean = (value) => {
  const text = String(value ?? "");
  if (!text || !looksLikeBrokenKorean(text)) return text;

  const knownLabel = KNOWN_BROKEN_LABELS.get(text.trim());
  if (knownLabel) return knownLabel;

  const recovered = decodeUtf8FromCp949(text);
  if (!recovered || !recovered.trim()) return text;

  return recovered;
};

/**
 * 직업명 표시용 정규화: 공백 정리 + 깨진 한글 복원.
 */
export const normalizeJobName = (value) => {
  const text = String(value ?? "").trim();
  if (!text) return "";
  return repairBrokenKorean(text).replace(/\s+/g, " ").trim();
};

/**
 * 내 자산 카드 등에 표시할 직업 목록을 만든다.
 * - jobs(배열) 또는 job(문자열)을 모두 받는다.
 * - '없음' 같은 빈 값을 걸러낸다.
 * - 교사/관리자 계정인데 직업이 비었거나 복원할 수 없을 만큼 깨져 있으면 '교사'로 표시한다.
 */
export const resolveJobNames = (
  rawJobs,
  { isTeacher = false, isAdmin = false } = {},
) => {
  const list = (Array.isArray(rawJobs) ? rawJobs : rawJobs ? [rawJobs] : [])
    .map(normalizeJobName)
    .filter((jobName) => jobName && !JOB_PLACEHOLDER_VALUES.includes(jobName));
  const unique = Array.from(new Set(list));

  if (isTeacher || isAdmin) {
    const readable = unique.filter(
      (jobName) => !looksLikeBrokenKorean(jobName),
    );
    if (readable.length) return readable;
    return [TEACHER_JOB_LABEL];
  }

  return unique;
};
