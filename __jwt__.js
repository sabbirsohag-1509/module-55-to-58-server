/****
 * 1. After LogIn server will create a automatically JWT token.
 * 
 * 2. Store it in the client side ( local storage, httponly cookies, in memory0)
 * 
 * 3. For asking for sensitive data: send a request with JWT token in the header.
 * 
 * 4. Server will verify the token, if the token is valid, then will provide the data..
 * 
 * 
 * 
 * 
 * 
 * 
 * ________________________Access token, Refresh Token___________________
 */