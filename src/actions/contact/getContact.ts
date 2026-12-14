import {
  escapeHtml,
  getMailConfig,
  honeypotField,
  isHoneypotFilled,
  sendFailure,
} from "@/lib/contact/security";
import { defineAction } from "astro:actions";
import { Resend } from "resend";
import { z } from "astro/zod";

// Display name in the inbox (COMPANY_INFO.name carries a dash: "Eliana Álvarez - Psicóloga").
const SENDER_NAME = "Eliana Álvarez Psicóloga";

export const getContact = defineAction({
  accept: "form",
  input: z.object({
    nombre: z
      .string()
      .min(3, "El nombre debe tener al menos 3 caracteres")
      .max(40, "El nombre debe tener menos de 40 caracteres"),
    email: z
      .email("El correo electrónico debe ser válido")
      .max(254, "El correo electrónico no puede exceder 254 caracteres"),
    tipo_consulta: z
      .string()
      .max(50, "El tipo de consulta no puede exceder 50 caracteres")
      .optional(),
    mensaje: z
      .string()
      .min(10, "El mensaje debe tener al menos 10 caracteres")
      .max(1000, "El mensaje no puede exceder 1000 caracteres"),
    privacidad: z
      .union([z.literal("true"), z.null()])
      .refine((val) => val === "true", {
        message: "Debes aceptar los términos y condiciones",
      }),
    ...honeypotField,
  }),
  handler: async ({ nombre, email, tipo_consulta, mensaje, website }) => {
    // Honeypot first: pretend success, send nothing.
    if (isHoneypotFilled(website)) return { ok: true };

    // Recipient and sender only from env vars; generic error if missing.
    const { apiKey, to, from } = getMailConfig(SENDER_NAME);

    // Every visitor value is escaped once, hrefs included.
    const safeNombre = escapeHtml(nombre);
    const safeEmail = escapeHtml(email);
    const safeTipoConsulta = escapeHtml(tipo_consulta);
    const safeMensaje = escapeHtml(mensaje);

    try {
      const { data, error } = await new Resend(apiKey).emails.send({
        from,
        to,
        subject: "Nueva consulta desde la web - Eliana Álvarez Psicóloga",
        replyTo: email,
        html: `<div style="max-width: 600px; margin: 0 auto; font-family: Arial, Helvetica, sans-serif; background-color: #F5F0EC; padding: 20px; border-radius: 10px;">

      <!-- Header -->
      <div style="background-color: #4A3060; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; margin-bottom: 0;">
        <h1 style="font-family: Georgia, serif; color: #F5F0EC; margin: 0; font-size: 24px; font-weight: bold;">Eliana Álvarez Psicóloga</h1>
        <p style="color: #D4C8E0; margin: 10px 0 0 0; font-size: 15px;">Nueva consulta recibida</p>
      </div>

      <!-- Body -->
      <div style="background: #FFFFFF; padding: 30px; border-radius: 0 0 10px 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.06);">

        <div style="margin-bottom: 24px;">
          <h3 style="font-family: Georgia, serif; color: #2D1F42; margin: 0 0 15px 0; font-size: 17px; border-bottom: 2px solid #4A3060; padding-bottom: 10px;">
            Información del Consultante
          </h3>

          <div style="background: #F9F6FC; padding: 20px; border-radius: 8px; border-left: 4px solid #4A3060;">
            <p style="margin: 0 0 10px 0; font-size: 15px;">
              <strong style="color: #2D1F42; display: inline-block; width: 80px;">Nombre:</strong>
              <span style="color: #4a4a4a;">${safeNombre}</span>
            </p>

            <p style="margin: 0 0 10px 0; font-size: 15px;">
              <strong style="color: #2D1F42; display: inline-block; width: 80px;">Email:</strong>
              <a href="mailto:${safeEmail}" style="color: #4A3060; text-decoration: none;">${safeEmail}</a>
            </p>

            ${
              tipo_consulta
                ? `<p style="margin: 0; font-size: 15px;">
              <strong style="color: #2D1F42; display: inline-block; width: 130px;">Tipo de consulta:</strong>
              <span style="color: #4a4a4a;">${safeTipoConsulta}</span>
            </p>`
                : ""
            }
          </div>
        </div>

        <div style="margin-bottom: 24px;">
          <h3 style="font-family: Georgia, serif; color: #2D1F42; margin: 0 0 15px 0; font-size: 17px; border-bottom: 2px solid #4A3060; padding-bottom: 10px;">
            Mensaje
          </h3>

          <div style="background: #F9F6FC; padding: 20px; border-radius: 8px; border-left: 4px solid #2D1F42;">
            <p style="color: #4a4a4a; line-height: 1.7; margin: 0; font-size: 15px; white-space: pre-wrap;">${safeMensaje}</p>
          </div>
        </div>

        <!-- Reply Button -->
        <div style="text-align: center; margin-bottom: 24px;">
          <a href="mailto:${safeEmail}?subject=Re: Tu consulta - Eliana Álvarez Psicóloga" style="display: inline-block; background-color: #4A3060; color: #FFFFFF; font-family: Arial, Helvetica, sans-serif; font-size: 15px; font-weight: bold; text-decoration: none; padding: 12px 28px; border-radius: 30px;">
            Responder a ${safeNombre}
          </a>
        </div>

        <!-- Footer -->
        <div style="text-align: center; padding-top: 20px; border-top: 1px solid #E8E0F0;">
          <p style="color: #9b8fa8; font-size: 13px; margin: 0;">
            Enviado el ${new Date().toLocaleDateString("es-CO", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "America/Sao_Paulo", // Netlify functions run in UTC
            })}
          </p>
        </div>

      </div>
    </div>`,
      });

      if (error) sendFailure(error);

      return { ok: true, data };
    } catch (err) {
      sendFailure(err);
    }
  },
});
