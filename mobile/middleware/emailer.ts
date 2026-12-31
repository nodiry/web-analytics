import 'bun';
import { Resend } from "resend";

const resend = new Resend(process.env.EMAIL);

export const send = async (receiver:string, passcode:number):Promise<String>=>{
    const success : string = 'success', fail : string = 'fail';
    try {
        await resend.emails.send({ 
            from: process.env.EMAIL_FROM || "onboarding@resend.dev",
            to:receiver,
            replyTo: process.env.EMAIL_REPLY_TO,
            subject:"One time passcode arrived.",
            html:`<p>Sir one time passcode has been sent 
            <strong>${passcode}<strong>
            please complete the authentication to carry on.<p>`
        });

        return success;
    } catch (error) {
        console.log(error);
        return fail;
    }
}