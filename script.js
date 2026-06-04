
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

const moodDisplayMap = {
    'happy': '😊 Happy',
    'proud': '✨ Proud',
    'neutral': '😐 Neutral',
    'tired': '😩 Tired',
    'stressed': '🤯 Stressed'
};

function startClock() {
    setInterval(() => {
        const now = new Date();
        const timeString = now.toLocaleTimeString('en-US', { hour12: false });
        document.getElementById('liveClock').textContent = timeString;
    }, 1000);
}
startClock();

function setDefaultDate() {
    const dateInput = document.getElementById('date');
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    dateInput.value = `${year}-${month}-${day}`;
}
setDefaultDate();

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

// ฟังก์ชันวาดการ์ดข้อมูล (อัปเดตให้โชว์ Badge ความรู้สึก)
function renderLogs(logsToShow) {
    logFeed.innerHTML = '';

    if (!logsToShow || logsToShow.length === 0) {
        logFeed.innerHTML = '<div class="status-text">ไม่พบข้อมูลบันทึกที่ค้นหา</div>';
        return;
    }

    logsToShow.forEach((log) => {
        const dateObj = new Date(log.date);
        const formattedDate = dateObj.toLocaleDateString('en-US', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });

        // ดึงค่าความรู้สึก ถ้าไม่มีให้ใช้ค่าเริ่มต้น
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
    <div>
        <button class="btn-delete" onclick="deleteLog('${log.id}')">ลบออก</button>
    </div>
    `;
        logFeed.appendChild(block);
    });
}

// ฟังก์ชันช่วยคัดกรองข้อมูลจากทั้ง Search และ Tabs
function applyFilters() {
    const keyword = searchInput.value.toLowerCase().trim();

    const filteredLogs = globalLogsArray.filter(log => {
        // 1. เช็ค Text Search
        const topicMatch = log.topic.toLowerCase().includes(keyword);
        const detailsMatch = log.details.toLowerCase().includes(keyword);
        const matchesSearch = topicMatch || detailsMatch;

        // 2. เช็ค Mood Filter
        const matchesMood = (currentFilter === 'all') || (log.feeling === currentFilter);

        return matchesSearch && matchesMood;
    });

    renderLogs(filteredLogs);
}

async function fetchLogs() {
    try {
        let { data: logs, error } = await _supabase
            .from('logs')
            .select('*')
            .order('date', { ascending: false });

        if (error) throw error;

        globalLogsArray = logs || [];
        calculateDashboardStats(globalLogsArray);
        applyFilters(); // เรียกใช้ฟังก์ชันคัดกรองตอนดึงข้อมูลเสร็จ

    } catch (error) {
        console.error(error);
        logFeed.innerHTML = '<div class="status-text" style="color: #cc8b86;">เกิดข้อผิดพลาดในการเชื่อมต่อกับคลาวด์</div>';
    }
}

// Event สำหรับช่องค้นหา
searchInput.addEventListener('input', applyFilters);

// Event สำหรับปุ่ม Tabs Filter
filterBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        // ลบคลาส active จากทุกปุ่ม
        filterBtns.forEach(b => b.classList.remove('active'));
        // ใส่คลาส active ให้ปุ่มที่โดนคลิก
        e.target.classList.add('active');

        // อัปเดตค่า currentFilter และรันฟังก์ชันกรอง
        currentFilter = e.target.getAttribute('data-filter');
        applyFilters();
    });
});

logForm.addEventListener('submit', async function (e) {
    e.preventDefault();

    submitBtn.disabled = true;
    submitBtn.textContent = 'SAVING...';

    const dateVal = document.getElementById('date').value;
    const feelingVal = document.getElementById('feeling').value; // รับค่าความรู้สึก
    const topicVal = document.getElementById('topic').value;
    const detailsVal = document.getElementById('details').value;

    try {
        // เพิ่มการส่งค่า feeling เข้าฐานข้อมูล
        const { error } = await _supabase
            .from('logs')
            .insert([{ date: dateVal, feeling: feelingVal, topic: topicVal, details: detailsVal }]);

        if (error) throw error;

        document.getElementById('topic').value = '';
        document.getElementById('details').value = '';
        document.getElementById('feeling').value = 'happy'; // รีเซ็ตค่าเริ่มต้น
        searchInput.value = '';

        // รีเซ็ต Filter กลับไปที่ All
        currentFilter = 'all';
        filterBtns.forEach(b => b.classList.remove('active'));
        document.querySelector('[data-filter="all"]').classList.add('active');

        setDefaultDate();
        await fetchLogs();

    } catch (error) {
        alert('บันทึกผิดพลาด: ' + error.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'SAVE RECORD ✨';
    }
});

async function deleteLog(id) {
    if (confirm('คุณต้องการลบบันทึกรายการนี้ใช่หรือไม่?')) {
        try {
            const { error } = await _supabase
                .from('logs')
                .delete()
                .eq('id', id);

            if (error) throw error;
            await fetchLogs();
        } catch (error) {
            alert('ลบข้อมูลไม่สำเร็จ: ' + error.message);
        }
    }
}

fetchLogs();
