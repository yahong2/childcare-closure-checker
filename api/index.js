// 어린이집 "월별 폐지시설 조회" (cpmsapi019) - Vercel 서버리스 함수용 버전
// -----------------------------------------------------------------------
// 로컬(server.js)과 Vercel(api/index.js) 둘 다에서 쓰는 공통 로직입니다.
// 차이점: 여기서는 app.listen()을 호출하지 않고 express app 자체를 export
// 합니다 — Vercel이 이 app을 받아서 요청마다 함수처럼 실행해줍니다.
// -----------------------------------------------------------------------

const express = require('express');
const path = require('path');
const xml2js = require('xml2js');
const XLSX = require('xlsx');

const app = express();

const CONFIG = {
  ENDPOINT_URL: process.env.CHILDCARE_API_ENDPOINT
    || 'http://api.childcare.go.kr/mediate/rest/cpmsapi019/cpmsapi019/request',
  SERVICE_KEY: process.env.CHILDCARE_API_KEY || 'REPLACE_ME_WITH_REAL_KEY',
};

// 로컬 개발 편의를 위해 정적 파일도 서빙 (Vercel 배포시엔 vercel.json의
// static 빌드가 우선 처리되므로 이 부분은 실제로 안 타는 경우가 많음)
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(express.json());

function currentYyyyMm() {
  const now = new Date();
  return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function buildUrl(yyyymm) {
  const url = new URL(CONFIG.ENDPOINT_URL);
  url.searchParams.set('key', CONFIG.SERVICE_KEY);
  url.searchParams.set('yyyymm', yyyymm || currentYyyyMm());
  return url.toString();
}

const KNOWN_ERROR_CODES = {
  'ERROR-100': '필수 값이 누락되어 있습니다.',
  'ERROR-200': '서버 에러가 발생하였습니다.',
  'INFO-100': '인증키가 유효하지 않습니다.',
  'INFO-200': '검색결과가 없습니다 (해당 월에 폐지 시설이 없을 수도 있습니다).',
  'INFO-300': '일 요청 건수를 초과하였습니다.',
  'INFO-400': '인증키가 만료되었습니다.',
};

app.get('/api/raw', async (req, res) => {
  const yyyymm = req.query.yyyymm || currentYyyyMm();
  try {
    const targetUrl = buildUrl(yyyymm);
    const apiRes = await fetch(targetUrl);
    const contentType = apiRes.headers.get('content-type') || '';
    const rawText = await apiRes.text();
    res.set('Content-Type', 'text/plain; charset=utf-8');
    res.send(
      `요청 URL: ${targetUrl}\n응답 Content-Type: ${contentType}\n상태코드: ${apiRes.status}\n\n----- 응답 원문 -----\n${rawText}`
    );
  } catch (err) {
    res.status(500).send('에러: ' + String(err));
  }
});

async function fetchFiltered(query) {
  const yyyymm = query.yyyymm || currentYyyyMm();
  const { sido, arcode } = query;

  if (CONFIG.SERVICE_KEY === 'REPLACE_ME_WITH_REAL_KEY') {
    throw Object.assign(new Error('키 미설정'), {
      status: 500,
      payload: { error: '인증키가 설정되지 않았습니다. Vercel 프로젝트의 Environment Variables에 CHILDCARE_API_KEY를 등록하세요.' },
    });
  }

  const targetUrl = buildUrl(yyyymm);
  const apiRes = await fetch(targetUrl);
  const rawText = await apiRes.text();
  const parsed = await xml2js.parseStringPromise(rawText, { explicitArray: false, trim: true });

  if (parsed.response && parsed.response.errcode) {
    const code = parsed.response.errcode;
    if (code === 'INFO-200') {
      return { yyyymm, total: 0, filteredCount: 0, results: [] };
    }
    throw Object.assign(new Error(code), {
      status: 502,
      payload: { error: `${code}: ${KNOWN_ERROR_CODES[code] || parsed.response.errmsg || '알 수 없는 오류'}` },
    });
  }

  let items = (parsed.response && parsed.response.item) || [];
  if (!Array.isArray(items)) items = [items];

  let filtered = items;
  if (arcode) {
    const codeSet = new Set(String(arcode).split(',').map((c) => c.trim()).filter(Boolean));
    filtered = filtered.filter((i) => codeSet.has(i.arcode || ''));
  } else if (sido) {
    filtered = filtered.filter((i) => (i.arcode || '').startsWith(sido));
  }

  return { yyyymm, total: items.length, filteredCount: filtered.length, results: filtered };
}

app.get('/api/search', async (req, res) => {
  try {
    const result = await fetchFiltered(req.query);
    res.json(result);
  } catch (err) {
    if (err.payload) return res.status(err.status || 500).json(err.payload);
    console.error(err);
    res.status(500).json({ error: '요청 처리 중 오류', detail: String(err) });
  }
});

app.get('/api/export', async (req, res) => {
  try {
    const result = await fetchFiltered(req.query);

    const rows = result.results.map((item) => ({
      '어린이집명': item.crname || '',
      '주소': item.craddr || '',
      '폐지일자': item.crstdate || '',
      '전화번호': item.crtel || '',
      '팩스번호': item.crfax || '',
      '정원': item.crcapat || '',
      '시군구코드': item.arcode || '',
      '홈페이지': item.crhome || '',
      '시설코드': item.stcode || '',
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet['!cols'] = [
      { wch: 24 }, { wch: 40 }, { wch: 10 }, { wch: 14 },
      { wch: 14 }, { wch: 6 }, { wch: 10 }, { wch: 24 }, { wch: 14 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, '폐원목록');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    const filename = `childcare-closures-${result.yyyymm}.xlsx`;

    res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.set('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    if (err.payload) return res.status(err.status || 500).json(err.payload);
    console.error(err);
    res.status(500).json({ error: '엑셀 생성 중 오류', detail: String(err) });
  }
});

module.exports = app;
