import "express";

export interface JwtUser {
    id_user: string;
    name: string;
    email: string;
    role: "Admin" | "Member";
}

declare global {
    namespace Express {
            interface Request {
            user?: JwtUser;
            }
    }
}
