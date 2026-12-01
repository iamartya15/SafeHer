/**
 * The SafeHer AI assistant's face: a friendly illustrated character.
 * A male character is shown to male users and a female character to
 * everyone else (female is the default: SafeHer is a women's safety
 * app, and guests have no gender on file). The choice follows the
 * signed-in user's profile gender, set in Profile settings.
 */
const AiAvatar = ({ gender, size = 40, typing = false }) => {
  const src = gender === 'male' ? '/images/ai-avatar-male.jpg' : '/images/ai-avatar-female.jpg';
  return (
    <span
      className={`relative inline-flex shrink-0 rounded-full p-[2px] bg-gradient-to-br from-fuchsia-500 to-violet-600 ${typing ? 'animate-pulse' : ''}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <img
        src={src}
        alt=""
        className="w-full h-full rounded-full object-cover"
        loading="lazy"
      />
    </span>
  );
};

export default AiAvatar;
