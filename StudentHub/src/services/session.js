import * as SecureStore from "expo-secure-store";

const tokenKey = "studyhub_token";
export function saveToken(token) {
  if (typeof token !== "string" || !token.trim()) throw Error("Jeton manquant.");
  return SecureStore.setItemAsync(tokenKey, token);
}
export const getToken = () => SecureStore.getItemAsync(tokenKey);
export const clearToken = () => SecureStore.deleteItemAsync(tokenKey);
