const responder = (mensaje, status = 200) =>
  Response.json({ mensaje }, { status });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/contacto") return env.ASSETS
      ? env.ASSETS.fetch(request)
      : new Response("No encontrado", { status: 404 });
    if (request.method !== "POST") return responder("No permitido", 405);

    try {
      const datos = await request.formData();
      const campo = (c) => String(datos.get(c) || "").trim();
      const nombre = campo("nombre").replace(/[\r\n]+/g, " ");
      const email = campo("email");
      const mensaje = campo("mensaje");

      if (!nombre || nombre.length > 100 || email.length > 200 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          !mensaje || mensaje.length > 5000) {
        return responder("Revisa los datos del formulario.", 400);
      }

      const verificacion = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify", {
          method: "POST",
          body: new URLSearchParams({
            secret: env.TURNSTILE_SECRET,
            response: campo("cf-turnstile-response")
          })
        });
      if (!(await verificacion.json()).success) {
        return responder("No se ha superado la comprobación antispam.", 403);
      }

      await env.EMAIL.send({
        to: env.DESTINO,
        from: { email: "web@antoraz.com", name: "Web de ilustración" },
        replyTo: email,
        subject: "Mensaje de " + nombre,
        text: "Nombre: " + nombre + "\nCorreo: " + email + "\n\n" + mensaje
      });
      return responder("Mensaje enviado. Gracias.");
    } catch (error) {
      console.error(error.code, error.message);
      return responder("No se ha podido enviar. Inténtalo más tarde.", 500);
    }
  }
};
