"use client";
import {useTranslations} from "next-intl";
import {useRouter} from "next/navigation";
import {AccountForm} from "@/components/auth/account-form";
import {authClient} from "@/lib/auth-client";
import {PASSWORD_MIN} from "@/lib/validation";
export function ResetPasswordForm({token,signInPath}:{token:string;signInPath:string}){
 const t=useTranslations("suiteAuth");const tr=useTranslations("auth");const router=useRouter();
 return <AccountForm title={t("reset")} hint={t("resetHint")} submitLabel={t("savePassword")}
  fields={[{name:"password",label:t("password"),type:"password",autoComplete:"new-password",required:true,minLength:PASSWORD_MIN},{name:"passwordConfirm",label:t("passwordConfirm"),type:"password",autoComplete:"new-password",required:true,minLength:PASSWORD_MIN}]}
  onSubmit={async values=>{const result=await authClient.resetPassword({newPassword:values.password,token});if(result.error)throw new Error(tr("resetInvalid"));router.replace(signInPath);router.refresh();}}/>;
}

