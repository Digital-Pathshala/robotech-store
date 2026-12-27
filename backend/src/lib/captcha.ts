export interface QuizChallenge {
  question: string;
  options: string[];
  answer: string;
}

export class CaptchaService {
  public static readonly MAX_FREE_LOGIN_ATTEMPTS = 3;

  private readonly quizBank: QuizChallenge[] = [
    {
      question: "Which voltage is standard for Arduino Uno logic pins?",
      options: ["3.3V", "5V", "12V", "24V"],
      answer: "5V",
    },
    {
      question: "What does the HC-SR04 sensor measure?",
      options: ["Temperature", "Distance", "Humidity", "Light"],
      answer: "Distance",
    },
    {
      question: "What is 7 + 8?",
      options: ["13", "14", "15", "16"],
      answer: "15",
    },
    {
      question: "Which component is commonly used to drive DC motors with Arduino?",
      options: ["L298N", "DHT11", "BMP280", "LDR"],
      answer: "L298N",
    },
    {
      question: "What is 12 - 5?",
      options: ["5", "6", "7", "8"],
      answer: "7",
    },
  ];

  public shouldRequireCaptcha(failedAttempts: number): boolean {
    return failedAttempts >= CaptchaService.MAX_FREE_LOGIN_ATTEMPTS;
  }

  public pickRandomQuiz(): QuizChallenge {
    const idx = Math.floor(Math.random() * this.quizBank.length);
    return this.quizBank[idx];
  }

  public verifyQuizAnswer(expectedAnswer: string, providedAnswer: string): boolean {
    return expectedAnswer.trim().toLowerCase() === providedAnswer.trim().toLowerCase();
  }
}

export const captchaService = new CaptchaService();
export const MAX_FREE_LOGIN_ATTEMPTS = CaptchaService.MAX_FREE_LOGIN_ATTEMPTS;
