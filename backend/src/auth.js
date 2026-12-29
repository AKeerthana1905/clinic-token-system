import jwt from 'jsonwebtoken';
export function auth(req,res,next){
 const header=req.headers.authorization;
 if(!header?.startsWith('Bearer ')) return res.status(401).json({message:'Login required'});
 try { req.user=jwt.verify(header.slice(7),process.env.JWT_SECRET); next(); }
 catch { return res.status(401).json({message:'Invalid or expired session'}); }
}
export function allow(...roles){return (req,res,next)=>roles.includes(req.user.role)?next():res.status(403).json({message:'Access denied'});}
