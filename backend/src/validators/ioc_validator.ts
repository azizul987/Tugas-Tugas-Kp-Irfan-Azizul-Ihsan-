import { isIP } from "node:net";

export const isValidIp = (v: string) => isIP(v) !== 0;

export const isValidHash = (v: string) => /^([a-f0-9]{32}|[a-f0-9]{64})$/i.test(v);

export const isValidUrl = (v: string) =>
  v.length <= 2048 && /^https?:\/\//i.test(v) && URL.canParse(v);

const pengecek = { ip: isValidIp, hash: isValidHash, url: isValidUrl };

export type IocType = keyof typeof pengecek;

export const isIocType = (v: unknown): v is IocType =>
  v === "ip" || v === "hash" || v === "url";

export const isValidIoc = (type: IocType, value: string) => pengecek[type](value);
