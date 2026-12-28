const jwt = require("jsonwebtoken");

function authenticateToken(req, res, next) {
    const authHeader = req.headers["authorization"];

    if (!authHeader || !authHeader.startsWith("Bearer ")){
        return res.status(401).json({ message: "Token tidak ditemukan" });
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error){
        return res.status(401).json({message: "Token tidak valid"})
    }
}

function requireRole(role){
    return function(req, res, next){
        if (!req.user || req.user.role != role){
            return res.status(403).json({message: "Akses ditolak"});
        }
        next();
    }
}

module.exports = {authenticateToken, requireRole};
