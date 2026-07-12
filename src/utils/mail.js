import Mailgen from "mailgen";
import nodemailer from "nodemailer";

const sendEmail = async (options) => {
    const mailGenerator = new Mailgen({
        theme: 'default',
        product: {
            name: 'YourAppName',
            link: 'https://yourapp.com/',
            // logo: 'https://yourapp.com/logo.png' // optional
        }
    });

    const emailTextual = mailGenerator.generatePlaintext(options.mailgenContent);
    const emailHtml = mailGenerator.generate(options.mailgenContent);

    const transporter = nodemailer.createTransport({
        host: process.env.MAIL_HOST,
        port: process.env.MAIL_PORT,
        auth: {
            user: process.env.MAIL_USER,
            pass: process.env.MAIL_PASS,
        },
    });

    const mail = {
        from: `"YourAppName" <noreply@yourapp.com>`,
        to: options.email,
        subject: options.subject,
        text: emailTextual,
        html: emailHtml,
    };

    try {
        await transporter.sendMail(mail);
    } catch (error) {
        console.error('Email service failed silently. Check MAIL_* env vars:', error.message);
        // don't throw — a failed email shouldn't crash registration/other flows
    }
};

const emailVerificationMailgenContent = (username, verificationUrl) => {
    return {
        body: {
            name: username,
            intro: "Welcome! We're excited to have you on board.",
            action: {
                instructions: 'To verify your email, please click the button below:',
                button: {
                    color: '#22BC66',
                    text: 'Verify your email',
                    link: verificationUrl,
                },
            },
            outro: [
                "If you did not create an account, no further action is required.",
                "This verification link will expire in 24 hours."
            ],
        },
    };
};

const forgotPasswordMailgenContent = (username, resetUrl) => {
    return {
        body: {
            name: username,
            intro: "We received a request to reset your password.",
            action: {
                instructions: 'Click the button below to reset your password:',
                button: {
                    color: '#DC4D2F',
                    text: 'Reset your password',
                    link: resetUrl,
                },
            },
            outro: [
                "If you did not request a password reset, please ignore this email — your password will remain unchanged.",
                "This link will expire in 20 minutes for security reasons."
            ],
        },
    };
};

export {
    sendEmail,
    forgotPasswordMailgenContent,
    emailVerificationMailgenContent,
};