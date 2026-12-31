-- Addresses are supplied by the private schedule, never embedded in the website.
on run argv
    set {actionName, fromAddress, toAddress, subjectLine, messageText, reportPath, previewPath} to argv
    set reportFile to (POSIX file reportPath) as alias
    set previewFile to (POSIX file previewPath) as alias
    tell application "Mail"
        set ready to false
        repeat with acct in (every account whose enabled is true)
            if (email addresses of acct) contains fromAddress then
                set ready to enabled of delivery account of acct
                exit repeat
            end if
        end repeat
        if not ready then error "Sending account unavailable"
        if (always cc myself) or (always bcc myself) then error "Automatic copies are enabled"
        if actionName is "check" then return "ready"
        if actionName is not "send" then error "Unknown action"

        set msg to make new outgoing message with properties {visible:false, sender:fromAddress, subject:subjectLine, content:return & return & messageText & return & return}
        tell msg
            make new to recipient at end of to recipients with properties {address:toAddress}
            tell content to make new attachment with properties {file name:previewFile} at before first paragraph
            tell content to make new attachment with properties {file name:reportFile} at after last paragraph
            if (count of to recipients) is not 1 or (address of first to recipient) is not toAddress then error "Unexpected recipient"
            if (count of cc recipients) + (count of bcc recipients) is not 0 then error "Unexpected copies"
        end tell
        if send msg then return "accepted"
        error "Mail could not send the report"
    end tell
end run
