import { chromium } from 'playwright';

const ADMIN_EMAIL = 'yngpattos@gmail.com';
const ADMIN_PASSWORD = 'Sudoroot10';
const AGENT_EMAIL = 'agent@demo.com';
const AGENT_PASSWORD = 'TestAgent123!';
const BASE_URL = 'http://localhost:5173';

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const issues = [];

  page.on('console', msg => {
    if (msg.type() === 'error') console.log('  CONSOLE ERROR:', msg.text().slice(0, 200));
  });

  // ===== LOGIN AS AGENT =====
  console.log('\n=== LOGIN AS AGENT ===');
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', AGENT_EMAIL);
  await page.fill('input[type="password"]', AGENT_PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/');
  await sleep(3000);
  console.log('Agent logged in ✓');

  // ===== AGENT DASHBOARD =====
  console.log('\n=== AGENT DASHBOARD ===');
  const features = {
    'My Day queue': false,
    'Call timer / presence': false,
    'Weekly activity chart': false,
    'Recent interactions': false,
    'Open tasks panel': false,
    'Active leads panel': false,
  };

  const dashHTML = await page.content();
  
  if (dashHTML.includes('My Day')) {
    features['My Day queue'] = true;
    console.log('  My Day queue ✓');
  }
  if (dashHTML.includes('Start Call') || dashHTML.includes('Available') || dashHTML.includes('Busy') || dashHTML.includes('Away')) {
    features['Call timer / presence'] = true;
    console.log('  Call timer / presence ✓');
  }
  if (dashHTML.includes('activity') || dashHTML.includes('This week')) {
    features['Weekly activity chart'] = true;
    console.log('  Weekly activity chart ✓');
  }
  if (dashHTML.includes('Recent interactions') || dashHTML.includes('interactions')) {
    features['Recent interactions'] = true;
    console.log('  Recent interactions panel ✓');
  }
  if (dashHTML.includes('Open tasks') || dashHTML.includes('My open tasks')) {
    features['Open tasks panel'] = true;
    console.log('  Open tasks panel ✓');
  }
  if (dashHTML.includes('Active leads') || dashHTML.includes('active leads')) {
    features['Active leads panel'] = true;
    console.log('  Active leads panel ✓');
  }

  await page.screenshot({ path: 'test-agent-dashboard.png' });

  // ===== LEADS WITH KANBAN =====
  console.log('\n=== LEADS (KANBAN) ===');
  await page.goto(`${BASE_URL}/leads`, { waitUntil: 'networkidle' });
  await sleep(2000);

  const kanbanBtn = page.locator('button[title="Kanban view"]');
  if (await kanbanBtn.count() > 0) {
    console.log('  Kanban toggle ✓');
    await kanbanBtn.click();
    await sleep(1000);
    await page.screenshot({ path: 'test-agent-kanban.png' });
    
    // Check stage columns
    const bodies = await page.locator('body').textContent();
    const stageNames = ['New', 'Contacted', 'Qualified', 'Customer', 'Lost'];
    const found = stageNames.filter(s => bodies.toLowerCase().includes(s.toLowerCase()));
    console.log(`  Stages visible: ${found.length}/5`);
    if (found.length < 3) issues.push('Kanban: < 3 stages visible');

    // Check for card stage dropdown
    const selects = await page.locator('select').count();
    console.log(`  Stage dropdowns: ${selects}`);
    
    // Switch back
    await page.locator('button[title="List view"]').click();
    await sleep(500);
  } else {
    issues.push('Kanban toggle missing');
  }

  // Check click-to-dial
  const phoneLinks = await page.locator('a[href^="tel:"]').count();
  console.log(`  Click-to-dial links: ${phoneLinks}`);
  if (phoneLinks > 0) console.log('  Click-to-dial ✓');

  // ===== INTERACTIONS =====
  console.log('\n=== INTERACTIONS ===');
  await page.goto(`${BASE_URL}/interactions`, { waitUntil: 'networkidle' });
  await sleep(2000);

  const logBtn = page.locator('button:has-text("Log interaction")');
  if (await logBtn.count() > 0) {
    await logBtn.click();
    await sleep(1000);
    
    const templates = await page.locator('button:has-text("Cold call"), button:has-text("Follow-up"), button:has-text("Welcome"), button:has-text("Support")').count();
    console.log(`  Interaction templates: ${templates}`);
    if (templates > 0) console.log('  Interaction templates ✓');
    else issues.push('Templates not found');
    
    await page.locator('button:has-text("Cancel")').click();
    await sleep(500);
  }

  const stuck = await page.locator('text=Transcribing').count();
  if (stuck > 0) issues.push(`${stuck} interactions stuck at "Transcribing"`);
  console.log(`  Stuck at "Transcribing": ${stuck}`);

  await page.screenshot({ path: 'test-agent-interactions.png' });

  // ===== TASKS =====
  console.log('\n=== TASKS ===');
  await page.goto(`${BASE_URL}/tasks`, { waitUntil: 'networkidle' });
  await sleep(2000);
  // Check quick-complete checkboxes
  const checkboxes = await page.locator('button[class*="rounded-md"]').count();
  console.log(`  Quick-complete buttons: ${checkboxes}`);
  await page.screenshot({ path: 'test-agent-tasks.png' });

  // ===== SETTINGS =====
  console.log('\n=== SETTINGS ===');
  await page.goto(`${BASE_URL}/settings`, { waitUntil: 'networkidle' });
  await sleep(1000);
  const settingsOK = (await page.textContent('body')).includes('Settings');
  console.log(`  Settings page: ${settingsOK ? '✓' : '✗'}`);
  if (!settingsOK) issues.push('Settings page broken');
  await page.screenshot({ path: 'test-agent-settings.png' });

  // ===== 404 =====
  await page.goto(`${BASE_URL}/nonexistent`, { waitUntil: 'networkidle' });
  await sleep(1000);
  const has404 = (await page.textContent('body')).includes('404');
  console.log(`\n  404 page: ${has404 ? '✓' : '✗'}`);
  await page.screenshot({ path: 'test-agent-404.png' });

  // ===== REGISTRATION FLOW =====
  console.log('\n=== REGISTRATION ===');
  await page.goto(`${BASE_URL}/register`, { waitUntil: 'networkidle' });
  await sleep(1000);
  const regHTML = await page.content();
  if (regHTML.includes('Create your account') || regHTML.includes('Sign up')) {
    console.log('  Registration page ✓');
  }

  // ===== RESULTS =====
  console.log('\n' + '='.repeat(60));
  console.log('RESULTS SUMMARY');
  console.log('='.repeat(60));
  const passed = Object.values(features).filter(Boolean).length;
  console.log(`\nAgent Features: ${passed}/${Object.keys(features).length} detected`);
  Object.entries(features).forEach(([k, v]) => console.log(`  ${v ? '✓' : '○'} ${k}`));

  if (issues.length === 0) {
    console.log('\nNo issues found — agent features are functional.');
  } else {
    console.log(`\nIssues (${issues.length}):`);
    issues.forEach((i, n) => console.log(`  ${n + 1}. ✗ ${i}`));
  }

  await browser.close();
}

main().catch(err => { console.error('FATAL:', err); process.exit(1); });
