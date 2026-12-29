import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import pool from './db.js';
import {auth,allow} from './auth.js';
dotenv.config();
const app=express(); app.use(cors()); app.use(express.json());
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});

app.get('/api/health',(req,res)=>res.json({status:'ok'}));

// Registration: doctors create a clinic; patients join an existing clinic.
app.post('/api/auth/register',async(req,res)=>{
 try{
  const {name,email,phone,password,role='patient',clinicName,address}=req.body;
  if(!name||!email||!phone||!password||password.length<8) return res.status(400).json({message:'Enter all details. Password must contain at least 8 characters.'});
  if(!['doctor','patient'].includes(role)) return res.status(400).json({message:'Invalid role'});
  const hash=await bcrypt.hash(password,12);
  const [result]=await pool.execute('INSERT INTO users(name,email,phone,password_hash,role) VALUES(?,?,?,?,?)',[name,email.toLowerCase(),phone,hash,role]);
  let clinicId=null;
  if(role==='doctor'){
   if(!clinicName) return res.status(400).json({message:'Clinic name is required for doctor registration'});
   const [clinic]=await pool.execute('INSERT INTO clinics(name,address,doctor_id) VALUES(?,?,?)',[clinicName,address||'',result.insertId]); clinicId=clinic.insertId;
  }
  const token=jwt.sign({id:result.insertId,name,role},process.env.JWT_SECRET,{expiresIn:'7d'});
  res.status(201).json({token,user:{id:result.insertId,name,email,phone,role},clinicId});
 }catch(e){res.status(500).json({message:e.code==='ER_DUP_ENTRY'?'Email already registered':'Registration failed'});}
});
app.post('/api/auth/login',async(req,res)=>{
 try{
  const {email,password}=req.body; const [rows]=await pool.execute('SELECT * FROM users WHERE email=?',[String(email||'').toLowerCase()]);
  if(!rows.length||!await bcrypt.compare(password||'',rows[0].password_hash)) return res.status(401).json({message:'Incorrect email or password'});
  const u=rows[0],token=jwt.sign({id:u.id,name:u.name,role:u.role},process.env.JWT_SECRET,{expiresIn:'7d'});
  res.json({token,user:{id:u.id,name:u.name,email:u.email,phone:u.phone,role:u.role}});
 }catch{res.status(500).json({message:'Login failed'});}
});
app.get('/api/clinics',async(req,res)=>{const [rows]=await pool.query('SELECT c.id,c.name,c.address,u.name AS doctor_name FROM clinics c JOIN users u ON u.id=c.doctor_id ORDER BY c.name');res.json(rows);});

app.post('/api/appointments',auth,allow('patient'),async(req,res)=>{
 const {clinicId,reason}=req.body; const date=today();
 if(!clinicId) return res.status(400).json({message:'Select a clinic'});
 const conn=await pool.getConnection();
 try{
  await conn.beginTransaction();
  const [clinic]=await conn.execute('SELECT id FROM clinics WHERE id=?',[clinicId]); if(!clinic.length) throw new Error('Clinic not found');
  const [max]=await conn.execute('SELECT COALESCE(MAX(token_number),0)+1 AS nextToken FROM appointments WHERE clinic_id=? AND appointment_date=? FOR UPDATE',[clinicId,date]);
  const number=max[0].nextToken;
  const [r]=await conn.execute('INSERT INTO appointments(clinic_id,patient_id,appointment_date,token_number,reason) VALUES(?,?,?,?,?)',[clinicId,req.user.id,date,number,reason||'']);
  await conn.commit(); res.status(201).json({id:r.insertId,tokenNumber:number,date,status:'waiting'});
 }catch(e){await conn.rollback();res.status(400).json({message:e.message||'Could not create token'});}finally{conn.release();}
});
app.get('/api/appointments/mine',auth,allow('patient'),async(req,res)=>{
 const [rows]=await pool.execute(`SELECT a.id,a.token_number,a.appointment_date,a.status,a.reason,c.name AS clinic_name,c.address,
 (SELECT COUNT(*) FROM appointments x WHERE x.clinic_id=a.clinic_id AND x.appointment_date=a.appointment_date AND x.token_number<a.token_number AND x.status IN ('waiting','serving')) AS ahead,
 (SELECT COUNT(*) FROM appointments x WHERE x.clinic_id=a.clinic_id AND x.appointment_date=a.appointment_date AND x.status='serving') AS serving
 FROM appointments a JOIN clinics c ON c.id=a.clinic_id WHERE a.patient_id=? ORDER BY a.id DESC`,[req.user.id]);
 res.json(rows.map(x=>({...x,estimated_minutes:Number(x.ahead)*10})));
});
app.get('/api/doctor/queue',auth,allow('doctor','receptionist'),async(req,res)=>{
 const [rows]=await pool.execute(`SELECT a.id,a.token_number,a.status,a.reason,u.name AS patient_name,u.phone FROM appointments a JOIN clinics c ON c.id=a.clinic_id JOIN users u ON u.id=a.patient_id WHERE c.doctor_id=? AND a.appointment_date=? ORDER BY a.token_number`,[req.user.id,today()]);res.json(rows);
});
app.patch('/api/doctor/appointments/:id/status',auth,allow('doctor','receptionist'),async(req,res)=>{
 const {status}=req.body;if(!['serving','completed','cancelled','waiting'].includes(status))return res.status(400).json({message:'Invalid status'});
 const [r]=await pool.execute(`UPDATE appointments a JOIN clinics c ON c.id=a.clinic_id SET a.status=? WHERE a.id=? AND c.doctor_id=?`,[status,req.params.id,req.user.id]);
 if(!r.affectedRows)return res.status(404).json({message:'Appointment not found'});res.json({message:'Token updated'});
});
app.get('/api/doctor/summary',auth,allow('doctor','receptionist'),async(req,res)=>{
 const [rows]=await pool.execute(`SELECT COUNT(*) total,SUM(status='waiting') waiting,SUM(status='serving') serving,SUM(status='completed') completed FROM appointments a JOIN clinics c ON c.id=a.clinic_id WHERE c.doctor_id=? AND a.appointment_date=?`,[req.user.id,today()]);res.json(rows[0]);
});

// Optional WhatsApp Cloud API notification endpoint. Configure credentials in .env.
app.post('/api/notifications/whatsapp',auth,allow('doctor','receptionist'),async(req,res)=>{
 const {to,message}=req.body;const {WHATSAPP_TOKEN,WHATSAPP_PHONE_NUMBER_ID}=process.env;
 if(!WHATSAPP_TOKEN||!WHATSAPP_PHONE_NUMBER_ID)return res.status(503).json({message:'WhatsApp integration is not configured'});
 try{const response=await fetch(`https://graph.facebook.com/v21.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`,{method:'POST',headers:{Authorization:`Bearer ${WHATSAPP_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to,type:'text',text:{body:message}})});const data=await response.json();if(!response.ok)return res.status(400).json({message:'WhatsApp send failed',details:data});res.json({message:'WhatsApp message sent'});}catch{res.status(500).json({message:'WhatsApp service error'});}
});
const port=process.env.PORT||5000;app.listen(port,()=>console.log(`Clinic API running on http://localhost:${port}`));
