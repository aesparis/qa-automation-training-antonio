## Status Codes:

200 - The request is successful
201 - The request is successful and the resource is created or updated
204 - The request is successful but the server returns no content
400 - The server could not process the request due to invalid, malformed or corrupted on the client side
401 - The server rejected the request because it lacks valid authentication credentials
403 - The server understands the request but refuses to process it
404 - The server cannot find the requested resource
409 - The request could not be completed because it conflicts with the current state of the resource on the server
422 - The server understands the request format and syntax but cannot process the instructions inside
500 - The server encounters an unexpected problem and could not complete your request

## TallyPay example from sandbox/README.md

Method: GET
Path: /api/me
Response: Success - 200 current user

## Spell out 401 vs 403

- 401: Authentication failure – You are not properly logged in
- 403: Authorization failure – You are logged in, but you don't have permission