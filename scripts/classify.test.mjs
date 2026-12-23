import test from 'node:test'; import assert from 'node:assert/strict';
import { classify, payFromText, showPay } from './classify.mjs';
const c = (title, kind = 'robots', text = '') => classify({ title, kind, text });
test('keeps the jobs the board is for', () => {
  assert.equal(c('Humanoid Robot Operator (Night Shift)'), 'operate');
  assert.equal(c('Robot Pilot- Tier 2'), 'operate');
  assert.equal(c('Remote Robotics Teleoperation Tech'), 'operate');
  assert.equal(c('Robotics Data Collection Operator - Seattle'), 'collect');
  assert.equal(c('Data Annotator (Satellite Imagery)', 'data'), 'label');
  assert.equal(c('Data Labelers- AV/ADAS', 'data'), 'label');
  assert.equal(c('AI Conversation Recording Contributor - Danish', 'data'), 'teach');
  assert.equal(c('Data Annotation Manager', 'vehicles'), 'run');
  assert.equal(c('Senior Software Engineer, Auto Labelling', 'vehicles'), 'build');
  assert.equal(c('Memory Developer (remote)', 'robots', 'You will do data collection for robot learning'), 'collect');
});
test('drops look-alikes', () => {
  for (const t of ['Manufacturing Engineer - Label Planner', 'Senior Talent Acquisition Partner - Robotics', 'Assembly Technician — Robot Body', 'Manager Robotic Sales Engineering', 'CNC Machinist', 'Mechanical Engineer - Robot Hand Structures']) assert.equal(c(t), null, t);
  assert.equal(c('Robotics Technician'), null);
});
test('reads pay', () => {
  assert.equal(showPay(payFromText('The range is $25 - $35 per hour')), '$25–$35 an hour');
  assert.equal(showPay(payFromText('pay: $120,000 — $150,000 USD')), '$120k–$150k a year');
  assert.equal(showPay(payFromText('Compensation: up to $30 per hour gross')), 'Up to $30 an hour');
  assert.equal(showPay(payFromText('range starts at $32/hr for day shift')), 'From $32 an hour');
  assert.equal(showPay(payFromText('16 hours per week at a CAD $30/hour contract rate')), 'CA$30 an hour');
  assert.equal(showPay(payFromText('$30 per hour of approved data')), '$30 per approved hour');
  assert.equal(payFromText('We raised $5 to $10 million'), null);
});
