// เชื่อมต่อฐานข้อมูล Supabase
const SUPABASE_URL = "https://lzgtgebvvperrtzrliuc.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx6Z3RnZWJ2dnBlcnJ0enJsaXVjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAzNzgzNDUsImV4cCI6MjA5NTk1NDM0NX0.JvtTjCc2GSeMHEVuGTGssqfgn5nn168H_wkKEeh8Opw";

const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const logForm = document.getElementById('logForm');
const logFeed = document.getElementById('logFeed');
const submitBtn = document.getElementById('submitBtn');
const searchInput = document.getElementById('searchInput');
const filterBtns = document.querySelectorAll('.filter-btn');

let globalLogsArray = [];
let currentFilter = 'all'; // เก็บค่า Filter ปัจจุบัน
let editingId = null; // ตัวแปรสำหรับเช็คสถานะว่ากำลัง "แก้ไข" บันทึกไหนอยู่

const moodDisplayMap = {
    'happy': '😊 Happy',
    'proud': '✨ Proud',
    'neutral': '😐 Neutral',
    'hurtback': '😖 Hurtback',
    'tired': '😩 Tired',
    'stressed': '🤯 Stressed'
};

// ฟังก์ชันนาฬิกา
function startClock() {
    setInterval(() => {
        const now = new Date();
        const timeString = now.toLocaleTimeString('en-US', { hour12: false });
        document.getElementById('liveClock').textContent = timeString;
    }, 1000);
}
startClock();

// ฟังก์ชันเซ็ตวันที่ปัจจุบันเป็นค่าเริ่มต้น
function setDefaultDate() {
    const dateInput = document.getElementById('date');
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    dateInput.value = `${year}-${month}-${day}`;
}
setDefaultDate();

// ฟังก์ชันคำนวณสถิติด้านบน
function calculateDashboardStats(logs) {
    document.getElementById('statTotal').textContent = logs.length;

    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const monthLogs = logs.filter(log => {
        const logDate = new Date(log.date);
        return logDate.getMonth() === currentMonth && logDate.getFullYear() === currentYear;
    });
    document.getElementById('statMonth').textContent = monthLogs.length;

    if (logs.length > 0) {
        const latestDate = new Date(logs[0].date);
        document.getElementById('statLatest').textContent = latestDate.toLocaleDateString('en-US', { day: '2-digit', month: 'short' }).toUpperCase();
    } else {
        document.getElementById('statLatest').textContent = "NONE";
    }
}

// ฟังก์ชันวาดการ์ดข้อมูลลงบนหน้าเว็บ
function renderLogs(logsToShow) {
    logFeed.innerHTML = '';

    if (!logsToShow || logsToShow.length === 0) {
        logFeed.innerHTML = '<div class="status-text">บ่ป๊ะข้อมูลที่ค้นผ่อ</div>';
        return;
    }

    logsToShow.forEach((log) => {
        const dateObj = new Date(log.date);
        const formattedDate = dateObj.toLocaleDateString('en-US', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });

        const moodLabel = moodDisplayMap[log.feeling] || '📝 Recorded';

        const block = document.createElement('div');
        block.className = 'log-block';

        block.innerHTML = `
    <div class="log-meta">
        <div class="log-date">${formattedDate}</div>
        <div class="log-mood-badge">${moodLabel}</div>
    </div>
    <div class="log-content">
        <h3>${log.topic}</h3>
        <p>${log.details}</p>
    </div>
    <div class="action-buttons">
        <button class="btn-edit" onclick="editLog('${log.id}')">แก้ไข</button>
        <button class="btn-delete" onclick="deleteLog('${log.id}')">ลบออก</button>
    </div>
    `;
        logFeed.appendChild(block);
    });
}

// ฟังก์ชันประมวลผลการค้นหาและการกรองอารมณ์
function applyFilters() {
    const keyword = searchInput.value.toLowerCase().trim();

    const filteredLogs = globalLogsArray.filter(log => {
        const topicMatch = log.topic.toLowerCase().includes(keyword);
        const detailsMatch = log.details.toLowerCase().includes(keyword);
        const matchesSearch = topicMatch || detailsMatch;
        const matchesMood = (currentFilter === 'all') || (log.feeling === currentFilter);

        return matchesSearch && matchesMood;
    });

    renderLogs(filteredLogs);
}

// ฟังก์ชันดึงข้อมูลทั้งหมดจาก Supabase
async function fetchLogs() {
    try {
        let { data: logs, error } = await _supabase
            .from('logs')
            .select('*')
            .order('date', { ascending: false });

        if (error) throw error;

        globalLogsArray = logs || [];
        calculateDashboardStats(globalLogsArray);
        applyFilters();

    } catch (error) {
        console.error(error);
        logFeed.innerHTML = '<div class="status-text" style="color: #cc8b86;">เกิดข้อผิดพลาดในการเชื่อมต่อกับคลาวด์</div>';
    }
}

// 🌟 ฟังก์ชันดึงข้อมูลเดิมกลับไปที่ฟอร์มเพื่อเตรียมแก้ไข
function editLog(id) {
    // ใช้ == เพื่อแก้ปัญหาเรื่องประเภทข้อมูลที่อาจไม่ตรงกัน (String vs Number)
    const logToEdit = globalLogsArray.find(log => log.id == id);
    if (!logToEdit) {
        console.error("เกิดข้อผิดพลาด: ไม่พบ ID นี้ในระบบ");
        return;
    }

    // นำข้อมูลกลับไปเติมลงในช่องกรอก
    document.getElementById('date').value = logToEdit.date;
    document.getElementById('feeling').value = logToEdit.feeling || 'happy';
    document.getElementById('topic').value = logToEdit.topic;
    document.getElementById('details').value = logToEdit.details;

    // เปลี่ยนสถานะเพื่อเข้าสู่โหมดแก้ไข
    editingId = id;
    submitBtn.textContent = 'แล้วละ 📝';
    ะ
    // เลื่อนหน้าจอขึ้นไปที่ฟอร์มอัตโนมัติ
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Event Listeners ต่างๆ
searchInput.addEventListener('input', applyFilters);

filterBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        filterBtns.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        currentFilter = e.target.getAttribute('data-filter');
        applyFilters();
    });
});

logForm.addEventListener('submit', async function (e) {
    e.preventDefault();

    submitBtn.disabled = true;
    submitBtn.textContent = 'SAVING...';

    const dateVal = document.getElementById('date').value;
    const feelingVal = document.getElementById('feeling').value;
    const topicVal = document.getElementById('topic').value;
    const detailsVal = document.getElementById('details').value;

    try {
        if (editingId) {
            // โหมด: อัปเดตข้อมูลเก่า
            const { error } = await _supabase
                .from('logs')
                .update({ date: dateVal, feeling: feelingVal, topic: topicVal, details: detailsVal })
                .eq('id', editingId);

            if (error) throw error;
            editingId = null; // รีเซ็ตตัวแปรกลับเป็นสถานะปกติ
        } else {
            // โหมด: สร้างข้อมูลใหม่
            const { error } = await _supabase
                .from('logs')
                .insert([{ date: dateVal, feeling: feelingVal, topic: topicVal, details: detailsVal }]);

            if (error) throw error;
        }

        // ล้างข้อมูลในฟอร์ม
        document.getElementById('topic').value = '';
        document.getElementById('details').value = '';
        document.getElementById('feeling').value = 'happy';
        searchInput.value = '';

        // รีเซ็ตปุ่ม Filter กลับไปที่ All
        currentFilter = 'all';
        filterBtns.forEach(b => b.classList.remove('active'));
        document.querySelector('[data-filter="all"]').classList.add('active');

        setDefaultDate();
        await fetchLogs();

    } catch (error) {
        alert('เกิดข้อผิดพลาดในการบันทึก: ' + error.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'แล้วละ ✨';
    }
});

async function deleteLog(id) {
    if (confirm('จะลบอันนี้ก๊ะ?')) {
        try {
            const { error } = await _supabase
                .from('logs')
                .delete()
                .eq('id', id);

            if (error) throw error;
            await fetchLogs();
        } catch (error) {
            alert('ลบข้อมูลบ่ได้: ' + error.message);
        }
    }
}

// โหลดข้อมูลครั้งแรกเมื่อเปิดหน้าเว็บ
fetchLogs();