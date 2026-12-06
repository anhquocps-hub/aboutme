// Các bộ phận của nhân vật. anchor = vị trí nhãn tên (toạ độ cục bộ), rest = độ lệch nhỏ khi ráp
export const PIECES = [
  { id: 'head',  color: 0xf59e0b, rest: [0, 0.04, 0],        anchor: [1.25, 6.95, 0.3] },
  { id: 'torso', color: 0x2563eb, rest: [0, 0, 0],           anchor: [0, 4.2, 0.95] },
  { id: 'armL',  color: 0x059669, rest: [-0.04, 0, 0],       anchor: [-2.2, 2.6, 0.6] },
  { id: 'armR',  color: 0x9333ea, rest: [0.04, 0, 0],        anchor: [2.2, 2.6, 0.6] },
  { id: 'legL',  color: 0xea580c, rest: [-0.02, -0.02, 0],   anchor: [-0.7, 0.3, 0.75] },
  { id: 'legR',  color: 0xdb2777, rest: [0.02, -0.02, 0],    anchor: [0.7, -2.4, 0.65] },
];
const LI = 'https://www.linkedin.com/in/hu%E1%BB%B3nh-qu%E1%BB%91c-289275185/';
const FB = 'https://www.facebook.com/anh.quoc.324190?locale=vi_VN';
const GH = 'https://github.com/anhquocps-hub';
const NOOK = 'https://github.com/MinhThienNguyen040905/mynook-location-recommendation-system';
const LOG = 'https://github.com/MinhThienNguyen040905/my-log-platform';
const chips = (a) => `<div class="chips">${a.map((x) => `<span>${x}</span>`).join('')}</div>`;
const list = (a) => `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const btn = (href, t) => `<a class="btn" href="${href}" target="_blank" rel="noopener">${t}</a>`;

const proj = (name, sub, tech, items, href, cta) => `<div class="proj"><h3>${name}</h3><div class="ps">${sub}</div>${chips(tech)}${list(items)}${btn(href, cta)}</div>`;
const grp = (t, a) => `<div class="grp"><b>${t}</b>${chips(a)}</div>`;

export const TEXT = {
  vi: {
    hint: 'Cuộn xuống để xem từng phần · bấm vào mảnh để xem ngay',
    cue: 'Cuộn xuống',
    role: 'Fullstack Developer (Fresher)',
    loc: 'Linh Xuân, Thủ Đức, TP.HCM',
    idl: 'MÃ ĐỊNH DANH',
    cv: 'Tải CV',
    close: 'Đóng',
    parts: {
      head: { no: '01', label: 'Giới thiệu', title: 'Huỳnh Anh Quốc', sub: 'Sinh viên năm cuối · Kỹ thuật phần mềm, UIT',
        html: `<p>Mình là sinh viên năm cuối ngành Kỹ thuật phần mềm tại Trường Đại học Công nghệ Thông tin (UIT), đang theo hướng Fullstack Developer, mạnh về frontend.</p>
               <p>Mình thích biến ý tưởng thành sản phẩm chạy được, đặc biệt là các ứng dụng web có tích hợp AI agent.</p>
               <p><b>Định hướng:</b> trở thành Fullstack Developer vững kỹ thuật, tham gia môi trường chuyên nghiệp để học hỏi và đóng góp vào sản phẩm thực tế.</p>` },
      torso: { no: '02', label: 'Câu chuyện', title: 'Câu chuyện của tôi', sub: 'Vì sao mình chọn con đường này',
        html: `<p><b>Vì sao chọn IT?</b> Mình bị thu hút bởi việc chỉ với một chiếc laptop cũng có thể tạo ra thứ người khác dùng được hằng ngày.</p>
               <p><b>Điều khiến mình thích lập trình:</b> cảm giác ý tưởng trong đầu hiện ra thành giao diện thật chỉ sau vài giờ, và mỗi lỗi tìm ra đều dạy mình thêm một điều.</p>
               <p><b>Hành trình:</b> bắt đầu từ nền tảng lập trình và cấu trúc dữ liệu, sau đó chuyển sang phát triển web fullstack và các ứng dụng tích hợp AI.</p>
               <p><b>Điều đáng nhớ:</b> lần đầu mô hình AI trong myLog đọc một dòng nhật ký và trả về nhận xét về cảm xúc đúng ý, khi đó mình hiểu AI có thể làm sản phẩm gần gũi với con người đến thế nào.</p>` },
      armL: { no: '03', label: 'Kỹ năng', title: 'Kỹ năng', sub: 'Kỹ thuật và kỹ năng mềm',
        html: `${grp('Ngôn ngữ', ['Java', 'TypeScript', 'JavaScript'])}${grp('Framework', ['Next.js', 'NestJS', 'React'])}${grp('Cơ sở dữ liệu', ['Supabase', 'PostgreSQL'])}${grp('Công cụ & AI', ['Git / GitHub', 'AI agent', 'OpenAI', 'Llama'])}${grp('Kỹ năng mềm', ['Thuyết trình', 'Edit video', 'Làm việc nhóm'])}` },
      legL: { no: '04', label: 'Học vấn', title: 'Học vấn', sub: '2023 – 2027',
        html: `<p><b>Trường Đại học Công nghệ Thông tin (UIT)</b><br>ĐHQG TP.HCM</p><p>Cử nhân Kỹ thuật phần mềm</p>${chips(['GPA 8.72/10'])}
               <p style="margin-top:14px"><b>Chứng chỉ</b></p><dl class="kv"><dt>TOEIC Nghe – Đọc</dt><dd>680 / 990</dd><dt>TOEIC Nói – Viết</dt><dd>220 / 400</dd></dl>` },
      armR: { no: '05', label: 'Kinh nghiệm', title: 'Kinh nghiệm', sub: 'Dự án đã tham gia · nhóm 2 người',
        html: `${proj('myNook', 'Nền tảng gợi ý quán ăn, quán cà phê', ['Next.js', 'NestJS', 'Supabase', 'Llama'], [
          '<b>Vai trò:</b> phụ trách chính frontend, tham gia REST API (NestJS) và thiết kế cơ sở dữ liệu.',
          'Tích hợp mô hình Llama để gợi ý địa điểm theo nhu cầu từng người dùng.',
          '<b>Học được:</b> phối hợp nhóm qua Git, chia module và thống nhất kiến trúc dự án.'], NOOK, 'Xem trên GitHub')}
        ${proj('myLog', 'Nhật ký thông minh phân tích hành vi và cảm xúc', ['Next.js', 'Java', 'Supabase', 'OpenAI'], [
          '<b>Vai trò:</b> phụ trách chính frontend, tham gia backend Java, lưu trữ và xác thực với Supabase.',
          'Tích hợp OpenAI để phân tích nội dung nhật ký, nhận diện cảm xúc và đưa ra nhận xét.',
          '<b>Học được:</b> thiết kế luồng dữ liệu và prompt cho tính năng AI, hoàn thiện sản phẩm đầy đủ chức năng.'], LOG, 'Xem trên GitHub')}` },
      legR: { no: '06', label: 'Ngoài code', title: 'Ngoài lập trình', sub: 'Con người đằng sau dòng code',
        html: `<dl class="kv"><dt>Sở thích</dt><dd>Tập gym, dựng video</dd><dt>Quan tâm</dt><dd>AI agent, sản phẩm số, phát triển bản thân</dd>
               <dt>Sách yêu thích</dt><dd>Nhà giả kim (Paulo Coelho)</dd><dt>Hoạt động</dt><dd>Tập gym đều đặn, thuyết trình và làm video trong các dự án</dd></dl>
               <p style="margin-top:14px"><b>Triết lý:</b> kỷ luật mỗi ngày quan trọng hơn cảm hứng nhất thời, và tiến bộ một chút mỗi ngày sẽ cộng lại thành khác biệt lớn.</p>` },
    },
  },
  en: {
    hint: 'Scroll down to explore each part · or click a piece',
    cue: 'Scroll down',
    role: 'Fullstack Developer (Entry-level)',
    loc: 'Linh Xuan, Thu Duc, HCMC',
    idl: 'IDENTITY CODE',
    cv: 'Download CV',
    close: 'Close',
    parts: {
      head: { no: '01', label: 'About', title: 'Huỳnh Anh Quốc', sub: 'Final-year student · Software Engineering, UIT',
        html: `<p>I'm a final-year Software Engineering student at the University of Information Technology (UIT), heading toward a Fullstack Developer role with a strength in frontend.</p>
               <p>I enjoy turning ideas into working products, especially web apps powered by AI agents.</p>
               <p><b>Goal:</b> to become a technically solid Fullstack Developer, joining a professional environment to learn and contribute to real products.</p>` },
      torso: { no: '02', label: 'My story', title: 'My story', sub: 'Why I chose this path',
        html: `<p><b>Why IT?</b> I'm drawn to the idea that a single laptop is enough to build something people use every day.</p>
               <p><b>What I love about coding:</b> seeing an idea in my head become a real interface within hours, and learning something new from every bug I track down.</p>
               <p><b>Journey:</b> I started with programming fundamentals and data structures, then moved on to fullstack web development and AI-powered apps.</p>
               <p><b>A memorable moment:</b> the first time the AI model in myLog read a journal entry and replied with an accurate emotional insight, when I saw how human-friendly AI products can feel.</p>` },
      armL: { no: '03', label: 'Skills', title: 'Skills', sub: 'Technical and soft skills',
        html: `${grp('Languages', ['Java', 'TypeScript', 'JavaScript'])}${grp('Frameworks', ['Next.js', 'NestJS', 'React'])}${grp('Databases', ['Supabase', 'PostgreSQL'])}${grp('Tools & AI', ['Git / GitHub', 'AI agents', 'OpenAI', 'Llama'])}${grp('Soft skills', ['Presentation', 'Video editing', 'Teamwork'])}` },
      legL: { no: '04', label: 'Education', title: 'Education', sub: '2023 – 2027',
        html: `<p><b>University of Information Technology (UIT)</b><br>VNU-HCM</p><p>Bachelor of Software Engineering</p>${chips(['GPA 8.72/10'])}
               <p style="margin-top:14px"><b>Certificates</b></p><dl class="kv"><dt>TOEIC Listening &amp; Reading</dt><dd>680 / 990</dd><dt>TOEIC Speaking &amp; Writing</dt><dd>220 / 400</dd></dl>` },
      armR: { no: '05', label: 'Experience', title: 'Experience', sub: 'Projects · teams of 2',
        html: `${proj('myNook', 'Restaurant and cafe recommendation platform', ['Next.js', 'NestJS', 'Supabase', 'Llama'], [
          '<b>Role:</b> led the frontend, contributed to REST APIs (NestJS) and database design.',
          'Integrated a Llama model to recommend places matching each user\'s needs.',
          '<b>Learned:</b> teamwork through Git, splitting modules and aligning on architecture.'], NOOK, 'View on GitHub')}
        ${proj('myLog', 'Smart journal with behavior and emotion analysis', ['Next.js', 'Java', 'Supabase', 'OpenAI'], [
          '<b>Role:</b> led the frontend, contributed to the Java backend, storage and authentication with Supabase.',
          'Integrated OpenAI to analyze journal entries, detect emotions and give feedback.',
          '<b>Learned:</b> designing data flows and prompts for AI features, and shipping a complete product.'], LOG, 'View on GitHub')}` },
      legR: { no: '06', label: 'Beyond code', title: 'Beyond coding', sub: 'The person behind the code',
        html: `<dl class="kv"><dt>Hobbies</dt><dd>Gym, video editing</dd><dt>Interests</dt><dd>AI agents, digital products, self-growth</dd>
               <dt>Favorite book</dt><dd>The Alchemist (Paulo Coelho)</dd><dt>Activities</dt><dd>Regular gym training; presenting and making videos for projects</dd></dl>
               <p style="margin-top:14px"><b>Philosophy:</b> daily discipline beats short-lived inspiration, and small improvements every day add up to a big difference.</p>` },
    },
  },
};
export { GH, LI, FB };
