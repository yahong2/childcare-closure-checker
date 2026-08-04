// 로컬 개발용 실행 진입점. 실제 라우트/로직은 api/index.js에 있고,
// 여기서는 그 express app을 가져와서 로컬에서만 app.listen()을 호출합니다.
// (Vercel에 배포될 때는 이 파일이 아니라 api/index.js가 그대로 사용됩니다.)

const app = require('./api/index.js');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`✅ 어린이집 폐원정보 임시 사이트 (로컬): http://localhost:${PORT}`);
});
