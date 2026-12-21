// Staging only. Keep Supabase verify_jwt enabled; the handler also checks user and scope.
import {createHandler} from "./handler.mjs";
Deno.serve(createHandler({env:(name:string)=>Deno.env.get(name)}));
